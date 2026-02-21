import smtplib
from email.message import EmailMessage
import time
import threading
from database import update_email_status

def check_smtp_connection(smtp_config):
    host = smtp_config.get('host')
    port = int(smtp_config.get('port', 587))
    user = smtp_config.get('user')
    password = smtp_config.get('password')
    
    server = None
    try:
        if port == 465:
            server = smtplib.SMTP_SSL(host, port, timeout=10)
        else:
            server = smtplib.SMTP(host, port, timeout=10)
            server.starttls()
            
        server.login(user, password)
        return True, "Bağlantı başarılı! Tüm yetkiler doğrulandı."
    except Exception as e:
        return False, str(e)
    finally:
        if server:
            try:
                server.quit()
            except:
                pass

def send_email_worker(smtp_config, email_data_list, subject, body, is_html=False):
    host = smtp_config.get('host')
    port = int(smtp_config.get('port', 587))
    user = smtp_config.get('user')
    password = smtp_config.get('password')
    delay = float(smtp_config.get('delay', 2.0))
    
    server = None
    try:
        if port == 465:
            server = smtplib.SMTP_SSL(host, port, timeout=15)
        else:
            server = smtplib.SMTP(host, port, timeout=15)
            server.starttls()
            
        server.login(user, password)
        
        for item in email_data_list:
            db_id = item['id']
            target = item['email']
            
            if not target.strip() or '@' not in target:
                update_email_status(db_id, 'Başarısız', 'Geçersiz Email Formatı')
                continue
            
            msg = EmailMessage()
            msg['Subject'] = subject
            msg['From'] = user
            msg['To'] = target.strip()
            
            if is_html:
                msg.set_content("HTML desteklenmiyor. Lütfen HTML destekleyen bir istemci kullanın.")
                msg.add_alternative(body, subtype='html')
            else:
                msg.set_content(body)
                
            try:
                server.send_message(msg)
                print(f"Başarılı: {target}")
                update_email_status(db_id, 'Başarılı', '')
            except Exception as e:
                print(f"Hata ({target}): {e}")
                update_email_status(db_id, 'Başarısız', str(e))
                
            time.sleep(delay)  # Delay to help prevent spam filtering
            
    except Exception as e:
        print(f"SMTP Bağlantı Hatası: {e}")
        # Mark all pending emails for this batch as failed due to connection error
        import sqlite3
        conn = sqlite3.connect('data.db', check_same_thread=False)
        c = conn.cursor()
        c.execute("UPDATE sent_emails SET status = 'Başarısız', error_message = ? WHERE status = 'Bekliyor'", (f"Sunucu Hatası: {str(e)}",))
        conn.commit()
        conn.close()
    finally:
        if server:
            try:
                server.quit()
            except:
                pass

def start_bulk_send(smtp_config, email_data_list, subject, body, is_html=False):
    thread = threading.Thread(
        target=send_email_worker, 
        args=(smtp_config, email_data_list, subject, body, is_html)
    )
    thread.daemon = True
    thread.start()
    return len(email_data_list)
