document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('mailerForm');
    const emailsArea = document.getElementById('emails');
    const emailCount = document.getElementById('emailCount');
    const submitBtn = document.getElementById('submitBtn');
    const statusAlert = document.getElementById('statusAlert');

    const smtpUser = document.getElementById('smtp_user');
    const smtpHost = document.getElementById('smtp_host');
    const smtpPort = document.getElementById('smtp_port');
    const testSmtpBtn = document.getElementById('testSmtpBtn');
    const smtpPass = document.getElementById('smtp_pass');

    let isSmtpVerified = false;

    const resetVerification = () => { isSmtpVerified = false; };
    smtpUser.addEventListener('input', resetVerification);
    smtpHost.addEventListener('input', resetVerification);
    smtpPort.addEventListener('input', resetVerification);
    smtpPass.addEventListener('input', resetVerification);

    // Auto-detect SMTP based on email, Optional but useful
    smtpUser.addEventListener('blur', () => {
        const email = smtpUser.value;
        if (email.includes('@gmail.com')) {
            if (!smtpHost.value) smtpHost.value = 'smtp.gmail.com';
            if (!smtpPort.value) smtpPort.value = '587';
        } else if (email.includes('@outlook.com') || email.includes('@hotmail.com')) {
            if (!smtpHost.value) smtpHost.value = 'smtp-mail.outlook.com';
            if (!smtpPort.value) smtpPort.value = '587';
        } else if (email.includes('@yahoo.com')) {
            if (!smtpHost.value) smtpHost.value = 'smtp.mail.yahoo.com';
            if (!smtpPort.value) smtpPort.value = '587';
        } else if (email.includes('@yandex.com') || email.includes('@yandex.com.tr')) {
            if (!smtpHost.value) smtpHost.value = 'smtp.yandex.com';
            if (!smtpPort.value) smtpPort.value = '465';
        }
    });

    // Update email count badge
    emailsArea.addEventListener('input', () => {
        const text = emailsArea.value;
        const count = text.split('\n').filter(e => e.trim() !== '').length;
        emailCount.textContent = `${count} Alıcı`;
        if (count > 0) {
            emailCount.style.color = '#fff';
            emailCount.style.background = 'rgba(16, 185, 129, 0.4)';
            emailCount.style.borderColor = 'rgba(16, 185, 129, 0.6)';
        } else {
            emailCount.style.color = '#93c5fd';
            emailCount.style.background = 'rgba(59, 130, 246, 0.2)';
            emailCount.style.borderColor = 'rgba(59, 130, 246, 0.3)';
        }
    });

    const cleanSmtpHost = (host) => {
        let cleaned = host.trim();
        if (cleaned.includes('@')) {
            cleaned = cleaned.replace('@', '.');
        }
        return cleaned;
    };

    // TEST SMTP Logic
    if (testSmtpBtn) {
        testSmtpBtn.addEventListener('click', async () => {
            const passVal = document.getElementById('smtp_pass').value;
            if (!smtpHost.value || !smtpPort.value || !smtpUser.value || !passVal) {
                statusAlert.className = 'alert alert-error';
                statusAlert.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> Lütfen tüm SMTP bilgilerini (Sunucu, Port, Kullanıcı, Şifre) doldurun.';
                return;
            }

            testSmtpBtn.disabled = true;
            testSmtpBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Test...';
            statusAlert.className = 'alert hidden';

            const correctedHost = cleanSmtpHost(smtpHost.value);
            smtpHost.value = correctedHost;

            try {
                const response = await fetch('/api/test_smtp', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        smtp_host: correctedHost,
                        smtp_port: parseInt(smtpPort.value),
                        smtp_user: smtpUser.value,
                        smtp_pass: passVal
                    })
                });

                const result = await response.json();
                statusAlert.className = 'alert';
                if (result.success) {
                    isSmtpVerified = true;
                    statusAlert.classList.add('alert-success');
                    statusAlert.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${result.message}`;
                } else {
                    isSmtpVerified = false;
                    statusAlert.classList.add('alert-error');
                    statusAlert.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> Bağlantı Hatası: ${result.message}`;
                }
            } catch (error) {
                isSmtpVerified = false;
                statusAlert.className = 'alert alert-error';
                statusAlert.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Sunucu hatası oluştu.`;
            } finally {
                testSmtpBtn.disabled = false;
                testSmtpBtn.innerHTML = '<i class="fa-solid fa-plug"></i> Test Et';
            }
        });
    }

    // Modal Logic
    const openHistoryBtn = document.getElementById('openHistoryBtn');
    const closeHistoryBtn = document.getElementById('closeHistoryBtn');
    const historyModal = document.getElementById('historyModal');
    const refreshHistoryBtn = document.getElementById('refreshHistoryBtn');
    const historyBody = document.getElementById('historyBody');

    const loadHistory = async () => {
        historyBody.innerHTML = '<tr><td colspan="6" style="text-align: center;"><i class="fa-solid fa-circle-notch fa-spin"></i> Yükleniyor...</td></tr>';
        try {
            const res = await fetch('/api/history');
            const data = await res.json();
            historyBody.innerHTML = '';

            if (data.emails.length === 0) {
                historyBody.innerHTML = '<tr><td colspan="6" style="text-align: center;">Henüz gönderim geçmişi bulunmamaktadır.</td></tr>';
                return;
            }

            data.emails.forEach(email => {
                const tr = document.createElement('tr');
                const safeStatus = email.status.toLowerCase().replace(/ı/g, 'i');
                const sCls = 'status-' + safeStatus;

                tr.innerHTML = `
                    <td>#${email.id}</td>
                    <td>${email.target_email}</td>
                    <td>${email.subject}</td>
                    <td>${new Date(email.sent_at).toLocaleString('tr-TR')}</td>
                    <td class="${sCls}">${email.status}</td>
                    <td style="color: var(--error); font-size: 0.85rem; max-width: 200px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${email.error_message || ''}">${email.error_message || '-'}</td>
                `;
                historyBody.appendChild(tr);
            });
        } catch (e) {
            historyBody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--error);">Veriler alınırken hata oluştu.</td></tr>';
        }
    };

    if (openHistoryBtn) {
        openHistoryBtn.addEventListener('click', () => {
            historyModal.classList.remove('hidden');
            loadHistory();
        });
    }

    if (closeHistoryBtn) {
        closeHistoryBtn.addEventListener('click', () => {
            historyModal.classList.add('hidden');
        });
    }

    if (refreshHistoryBtn) {
        refreshHistoryBtn.addEventListener('click', loadHistory);
    }

    // Close modal on outside click
    window.addEventListener('click', (e) => {
        if (e.target === historyModal) {
            historyModal.classList.add('hidden');
        }
        if (typeof inboxModal !== 'undefined' && e.target === inboxModal) {
            inboxModal.classList.add('hidden');
        }
        if (typeof readerModal !== 'undefined' && e.target === readerModal) {
            readerModal.classList.add('hidden');
        }
    });

    // Inbox Logic
    const openInboxBtn = document.getElementById('openInboxBtn');
    const closeInboxBtn = document.getElementById('closeInboxBtn');
    const inboxModal = document.getElementById('inboxModal');
    const refreshInboxBtn = document.getElementById('refreshInboxBtn');
    const inboxList = document.getElementById('inboxList');

    const readerModal = document.getElementById('readerModal');
    const closeReaderBtn = document.getElementById('closeReaderBtn');
    const readerSubject = document.getElementById('readerSubject');
    const readerMeta = document.getElementById('readerMeta');
    const readerBody = document.getElementById('readerBody');

    const loadInbox = async () => {
        const passVal = document.getElementById('smtp_pass').value;
        if (!smtpHost.value || !smtpUser.value || !passVal) {
            inboxList.innerHTML = '<div style="text-align: center; color: var(--error);">Lütfen önce SMTP Ayarları bölümünden Sunucu, E-mail ve Şifre bilgilerinizi giriniz.</div>';
            return;
        }

        inboxList.innerHTML = '<div style="text-align: center;"><i class="fa-solid fa-circle-notch fa-spin"></i> Yükleniyor...</div>';
        try {
            const res = await fetch('/api/inbox', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    smtp_host: smtpHost.value,
                    smtp_user: smtpUser.value,
                    smtp_pass: passVal
                })
            });
            const data = await res.json();

            if (!data.success) {
                inboxList.innerHTML = `<div style="text-align: center; color: var(--error);">${data.message}</div>`;
                return;
            }

            if (data.emails.length === 0) {
                inboxList.innerHTML = '<div style="text-align: center;">Gelen kutunuzda mesaj bulunamadı.</div>';
                return;
            }

            inboxList.innerHTML = '';
            data.emails.forEach(email => {
                const item = document.createElement('div');
                item.className = 'inbox-item';
                item.innerHTML = `
                    <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                        <strong>${email.from}</strong>
                        <span style="font-size: 0.8rem; color: var(--text-secondary);">${email.date}</span>
                    </div>
                    <div style="color: #e2e8f0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${email.subject}</div>
                `;
                item.addEventListener('click', () => openEmailReader(email.id, email.subject, email.from, email.date));
                inboxList.appendChild(item);
            });
        } catch (e) {
            inboxList.innerHTML = '<div style="text-align: center; color: var(--error);">Bağlantı hatası oluştu.</div>';
        }
    };

    const openEmailReader = async (id, subject, from, date) => {
        readerModal.classList.remove('hidden');
        readerSubject.textContent = subject;
        readerMeta.innerHTML = `<strong>Kimden:</strong> ${from} | <strong>Tarih:</strong> ${date}`;
        readerBody.innerHTML = '<div style="text-align: center;"><i class="fa-solid fa-circle-notch fa-spin"></i> İçerik yükleniyor...</div>';

        try {
            const passVal = document.getElementById('smtp_pass').value;
            const res = await fetch('/api/inbox/read', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    smtp_host: smtpHost.value,
                    smtp_user: smtpUser.value,
                    smtp_pass: passVal,
                    email_id: id
                })
            });
            const data = await res.json();
            if (data.success) {
                if (data.data.is_html) {
                    readerBody.innerHTML = `<iframe srcdoc="${data.data.content.replace(/"/g, '&quot;')}" style="width: 100%; height: 50vh; border: none; background: #fff; border-radius: 8px;"></iframe>`;
                } else {
                    readerBody.innerHTML = `<pre style="white-space: pre-wrap; word-wrap: break-word;">${data.data.content}</pre>`;
                }
            } else {
                readerBody.innerHTML = `<div style="color: var(--error);">${data.message}</div>`;
            }
        } catch (e) {
            readerBody.innerHTML = '<div style="color: var(--error);">İçerik çekilirken hata oluştu.</div>';
        }
    };

    if (openInboxBtn) {
        openInboxBtn.addEventListener('click', () => {
            inboxModal.classList.remove('hidden');
            loadInbox();
        });
    }

    if (closeInboxBtn) {
        closeInboxBtn.addEventListener('click', () => {
            inboxModal.classList.add('hidden');
        });
    }

    if (refreshInboxBtn) {
        refreshInboxBtn.addEventListener('click', loadInbox);
    }

    if (closeReaderBtn) {
        closeReaderBtn.addEventListener('click', () => {
            readerModal.classList.add('hidden');
        });
    }

    // Form Submit
    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        if (!isSmtpVerified) {
            statusAlert.className = 'alert alert-error';
            statusAlert.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Lütfen Gönderimi Başlatmadan önce, yukarıdaki <strong>Test Et</strong> butonuna basarak SMTP bağlantınızı doğrulayın! Ayrıca Google Uygulama Şifrenizi aldığınızdan emin olun.`;

            // Kullanıcının dikkatini çekmek için butonu sallandırt
            if (testSmtpBtn) {
                testSmtpBtn.style.animation = 'none';
                void testSmtpBtn.offsetWidth;
                testSmtpBtn.style.animation = 'slideUp 0.3s ease-in-out alternate 2';
                testSmtpBtn.style.border = '1px solid var(--accent-3)';
                setTimeout(() => { testSmtpBtn.style.border = ''; }, 1500);
            }
            return;
        }

        // Disable button, show loading
        const originalBtnContent = submitBtn.innerHTML;
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<div class="spinner"></div> <span style="margin-left:5px;">İşlem Başlatılıyor...</span>';

        statusAlert.className = 'alert hidden';

        const data = {
            smtp_host: cleanSmtpHost(smtpHost.value),
            smtp_port: parseInt(smtpPort.value),
            smtp_user: smtpUser.value,
            smtp_pass: document.getElementById('smtp_pass').value,
            delay: parseFloat(document.getElementById('delay').value),
            emails: emailsArea.value,
            subject: document.getElementById('subject').value,
            body: document.getElementById('body').value,
            is_html: document.getElementById('is_html').checked
        };

        smtpHost.value = data.smtp_host; // Ekranı da güncelle

        try {
            const response = await fetch('/api/send', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            statusAlert.className = 'alert';
            if (response.ok) {
                statusAlert.classList.add('alert-success');
                statusAlert.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${result.message}`;
            } else {
                statusAlert.classList.add('alert-error');
                statusAlert.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> ${result.error || 'Bir hata oluştu.'}`;
            }
        } catch (error) {
            statusAlert.className = 'alert alert-error';
            statusAlert.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Sunucu ile bağlantı kurulamadı: ${error.message}`;
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalBtnContent;
        }
    });
});
