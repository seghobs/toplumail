import imaplib
import email
from email.header import decode_header
import ssl

def guess_imap_host(smtp_host):
    host_map = {
        'smtp.gmail.com': 'imap.gmail.com',
        'smtp-mail.outlook.com': 'outlook.office365.com',
        'smtp.mail.yahoo.com': 'imap.mail.yahoo.com',
        'smtp.yandex.com': 'imap.yandex.com',
        'smtp.yandex.com.tr': 'imap.yandex.com.tr'
    }
    return host_map.get(smtp_host, f"imap.{smtp_host.replace('smtp.', '', 1)}") if smtp_host.startswith('smtp.') else smtp_host

def decode_str(s):
    if not s:
        return ""
    try:
        value, charset = decode_header(s)[0]
        if charset:
            return value.decode(charset)
        if isinstance(value, bytes):
            return value.decode('utf-8', errors='ignore')
        return value
    except:
        return str(s)

def connect_imap(smtp_host, user, password):
    imap_host = guess_imap_host(smtp_host)
    try:
        context = ssl.create_default_context()
        mail = imaplib.IMAP4_SSL(imap_host, 993, ssl_context=context)
        mail.login(user, password)
        return mail, None
    except Exception as e:
        return None, str(e)

def get_inbox_emails(smtp_host, user, password, limit=20):
    mail, error = connect_imap(smtp_host, user, password)
    if not mail:
        return [], error
        
    try:
        mail.select("inbox")
        status, messages = mail.search(None, "ALL")
        if status != "OK":
            return [], "Gelen kutusu okunamadı."
            
        email_ids = messages[0].split()
        latest_email_ids = email_ids[-limit:]
        latest_email_ids.reverse() # En yeni en üstte
        
        emails = []
        for e_id in latest_email_ids:
            res, msg_data = mail.fetch(e_id, "(RFC822.SIZE ENVELOPE BODY.PEEK[HEADER.FIELDS (SUBJECT FROM DATE)])")
            if res != "OK":
                continue
                
            for response_part in msg_data:
                if isinstance(response_part, tuple):
                    msg = email.message_from_bytes(response_part[1])
                    subject = decode_str(msg.get("Subject"))
                    from_ = decode_str(msg.get("From"))
                    date_ = decode_str(msg.get("Date"))
                    
                    emails.append({
                        'id': e_id.decode(),
                        'subject': subject or "(Konu Yok)",
                        'from': from_,
                        'date': date_
                    })
        mail.logout()
        return emails, None
    except Exception as e:
        return [], str(e)
        
def get_email_body(smtp_host, user, password, email_id):
    mail, error = connect_imap(smtp_host, user, password)
    if not mail:
        return "", error
        
    try:
        mail.select("inbox")
        res, msg_data = mail.fetch(email_id.encode(), "(RFC822)")
        if res != "OK":
            return "", "E-posta içeriği getirilemedi."
            
        body_content = ""
        is_html = False
        
        for response_part in msg_data:
            if isinstance(response_part, tuple):
                msg = email.message_from_bytes(response_part[1])
                
                if msg.is_multipart():
                    for part in msg.walk():
                        content_type = part.get_content_type()
                        content_disposition = str(part.get("Content-Disposition"))
                        
                        try:
                            if content_type == "text/plain" and "attachment" not in content_disposition:
                                if not is_html: # HTML content is better if both exist
                                    body_content = part.get_payload(decode=True).decode(part.get_content_charset() or 'utf-8', errors='ignore')
                            elif content_type == "text/html" and "attachment" not in content_disposition:
                                body_content = part.get_payload(decode=True).decode(part.get_content_charset() or 'utf-8', errors='ignore')
                                is_html = True
                        except:
                            pass
                else:
                    content_type = msg.get_content_type()
                    try:
                        body_content = msg.get_payload(decode=True).decode(msg.get_content_charset() or 'utf-8', errors='ignore')
                        if content_type == "text/html":
                            is_html = True
                    except:
                        body_content = msg.get_payload()
        
        mail.logout()
        return {'content': body_content, 'is_html': is_html}, None
    except Exception as e:
        return "", str(e)
