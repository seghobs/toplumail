from flask import Flask, render_template, request, jsonify
from mailer import start_bulk_send, check_smtp_connection
from database import init_db, insert_email, get_all_emails
from imap_reader import get_inbox_emails, get_email_body
import os
import uuid

app = Flask(__name__)

# Veritabanını başlat
init_db()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/test_smtp', methods=['POST'])
def test_smtp():
    data = request.json
    smtp_config = {
        'host': data.get('smtp_host', '').strip(),
        'port': data.get('smtp_port'),
        'user': data.get('smtp_user', '').strip(),
        'password': data.get('smtp_pass')
    }
    
    if not all([smtp_config['host'], smtp_config['port'], smtp_config['user'], smtp_config['password']]):
        return jsonify({'success': False, 'message': 'Eksik SMTP bilgisi!'})
        
    success, message = check_smtp_connection(smtp_config)
    return jsonify({'success': success, 'message': message})

@app.route('/api/history', methods=['GET'])
def history():
    emails = get_all_emails()
    return jsonify({'emails': emails})

@app.route('/api/send', methods=['POST'])
def send_emails():
    data = request.json
    
    smtp_config = {
        'host': data.get('smtp_host', '').strip(),
        'port': data.get('smtp_port'),
        'user': data.get('smtp_user', '').strip(),
        'password': data.get('smtp_pass'),
        'delay': data.get('delay', 2)
    }
    
    emails_str = data.get('emails', '')
    subject = data.get('subject', '')
    body = data.get('body', '')
    is_html = data.get('is_html', False)
    
    if not all([smtp_config['host'], smtp_config['port'], smtp_config['user'], smtp_config['password']]):
        return jsonify({'error': 'Eksik SMTP bilgisi! Lütfen tüm ayarları doldurun.'}), 400
        
    if not emails_str or not subject or not body:
        return jsonify({'error': 'Email listesi, Konu Başlığı veya Mesaj İçeriği eksik!'}), 400
        
    batch_id = str(uuid.uuid4())
    email_list_raw = [e.strip() for e in emails_str.replace(',', '\n').split('\n') if e.strip()]
    
    email_data_list = []
    for email in email_list_raw:
        if email:
            db_id = insert_email(batch_id, email, subject, status='Bekliyor')
            email_data_list.append({'id': db_id, 'email': email})

    if not email_data_list:
        return jsonify({'error': 'Geçerli bir email adresi bulunamadı!'}), 400

    count = start_bulk_send(smtp_config, email_data_list, subject, body, is_html)
    
    return jsonify({
        'success': True, 
        'message': f'{count} email için gönderim işlemi arka planda başlatıldı.',
        'count': count
    })

@app.route('/api/inbox', methods=['POST'])
def inbox():
    data = request.json
    smtp_host = data.get('smtp_host', '').strip()
    user = data.get('smtp_user', '').strip()
    password = data.get('smtp_pass')
    
    if not all([smtp_host, user, password]):
        return jsonify({'success': False, 'message': 'Eksik bilgi: Sunucu, Kullanıcı Adı veya Şifre gerekli!'})
        
    emails, error = get_inbox_emails(smtp_host, user, password, limit=20)
    if error:
        return jsonify({'success': False, 'message': error})
        
    return jsonify({'success': True, 'emails': emails})

@app.route('/api/inbox/read', methods=['POST'])
def read_email():
    data = request.json
    smtp_host = data.get('smtp_host', '').strip()
    user = data.get('smtp_user', '').strip()
    password = data.get('smtp_pass')
    email_id = data.get('email_id')
    
    if not all([smtp_host, user, password, email_id]):
        return jsonify({'success': False, 'message': 'Eksik bilgi!'})
        
    body_data, error = get_email_body(smtp_host, user, password, email_id)
    if error:
        return jsonify({'success': False, 'message': error})
        
    return jsonify({'success': True, 'data': body_data})

if __name__ == '__main__':
    # Klasörlerin var olduğundan emin ol
    os.makedirs('templates', exist_ok=True)
    os.makedirs('static/css', exist_ok=True)
    os.makedirs('static/js', exist_ok=True)
    
    print("\\n🚀 Nexus Mailer başlatılıyor...")
    print("👉 Tarayıcınızda açın: http://127.0.0.1:5000\\n")
    app.run(debug=True, port=5000)
