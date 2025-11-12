// DOM Elements
const donationTypeRadios = document.querySelectorAll('input[name="donationType"]');
const childInfoSection = document.getElementById('childInfo');
const childNameInput = document.getElementById('childName');
const childCodeInput = document.getElementById('childCode');
const phonecardInfoSection = document.getElementById('phonecardInfo');
const cardProviderInput = document.getElementById('cardProvider');
const cardValueInput = document.getElementById('cardValue');
const cardCodeInput = document.getElementById('cardCode');
const cardSerialInput = document.getElementById('cardSerial');
const generateQRBtn = document.getElementById('generateQR');
const btnText = document.getElementById('btnText');
const qrSection = document.getElementById('qrSection');
const qrCanvas = document.getElementById('qrCanvas');
const modalOverlay = document.getElementById('modalOverlay');
const modalMessage = document.getElementById('modalMessage');
const modalClose = document.getElementById('modalClose');
const modalOK = document.getElementById('modalOK');

// THÔNG TIN QUAN TRỌNG: Vui lòng xác minh thông tin ngân hàng dưới đây.
// Ngân hàng Chính sách xã hội (VBSP) hiện không được hỗ trợ bởi VietQR.
// Bạn cần sử dụng tài khoản tại một ngân hàng được Napas hỗ trợ (ví dụ: BIDV, Vietcombank,...).
// Mã BIN '970418' của BIDV được dùng làm VÍ DỤ.
// BẠN PHẢI THAY THẾ BẰNG THÔNG TIN NGÂN HÀNG TRUNG GIAN CHÍNH XÁC.
const ACCOUNT_INFO = {
    holder: 'Cặp lá yêu thương',
    number: '1000001001242424', // Số tài khoản bạn cung cấp
    bank: 'VBSP',
    bin: '970418' // VÍ DỤ: Mã BIN của BIDV. BẠN PHẢI THAY THẾ!
};

// Khởi tạo trang khi nội dung đã sẵn sàng
document.addEventListener('DOMContentLoaded', function() {
    initializeEventListeners();
    updateChildInfoVisibility();
    updateGenerateButtonState();
});


function initializeEventListeners() {
    donationTypeRadios.forEach(radio => {
        radio.addEventListener('change', handleDonationTypeChange);
    });

    generateQRBtn.addEventListener('click', handleGenerateQR);

    modalClose.addEventListener('click', hideModal);
    modalOK.addEventListener('click', hideModal);
    modalOverlay.addEventListener('click', function(e) {
        if (e.target === modalOverlay) hideModal();
    });

    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && modalOverlay.style.display !== 'none') {
            hideModal();
        }
    });

    childNameInput.addEventListener('input', updateGenerateButtonState);
    childCodeInput.addEventListener('input', updateGenerateButtonState);

    cardProviderInput.addEventListener('change', updateGenerateButtonState);
    cardValueInput.addEventListener('change', updateGenerateButtonState);
    cardCodeInput.addEventListener('input', updateGenerateButtonState);
    cardSerialInput.addEventListener('input', updateGenerateButtonState);
}

function handleDonationTypeChange() {
    updateChildInfoVisibility();
    hideQRSection();
    updateGenerateButtonState();
}

function updateChildInfoVisibility() {
    const selectedType = document.querySelector('input[name="donationType"]:checked').value;

    // Handle child info section
    const shouldShowChild = selectedType === 'specific';
    if (shouldShowChild) {
        childInfoSection.style.display = 'block';
        setTimeout(() => childInfoSection.classList.add('show'), 10);
    } else {
        childInfoSection.classList.remove('show');
        setTimeout(() => {
             if(childInfoSection.classList.contains('show') === false) {
                childInfoSection.style.display = 'none';
             }
        }, 300);
        childNameInput.value = '';
        childCodeInput.value = '';
    }

    // Handle phonecard info section
    const shouldShowPhonecard = selectedType === 'phonecard';
    if (shouldShowPhonecard) {
        phonecardInfoSection.style.display = 'block';
        setTimeout(() => phonecardInfoSection.classList.add('show'), 10);
        btnText.textContent = 'Gửi thông tin thẻ cào';
    } else {
        phonecardInfoSection.classList.remove('show');
        setTimeout(() => {
             if(phonecardInfoSection.classList.contains('show') === false) {
                phonecardInfoSection.style.display = 'none';
             }
        }, 300);
        cardProviderInput.value = '';
        cardValueInput.value = '';
        cardCodeInput.value = '';
        cardSerialInput.value = '';
        btnText.textContent = 'Tạo mã QR chuyển khoản';
    }
}

function updateGenerateButtonState() {
    const selectedType = document.querySelector('input[name="donationType"]:checked').value;
    let isValid = true;

    if (selectedType === 'specific') {
        isValid = childNameInput.value.trim() !== '' && childCodeInput.value.trim() !== '';
    } else if (selectedType === 'phonecard') {
        isValid = cardProviderInput.value !== '' &&
                  cardValueInput.value !== '' &&
                  cardCodeInput.value.trim() !== '' &&
                  cardSerialInput.value.trim() !== '';
    }

    generateQRBtn.disabled = !isValid;
}

function handleGenerateQR() {
    const selectedType = document.querySelector('input[name="donationType"]:checked').value;

    // Handle phonecard submission
    if (selectedType === 'phonecard') {
        if (!cardProviderInput.value || !cardValueInput.value ||
            !cardCodeInput.value.trim() || !cardSerialInput.value.trim()) {
            showModal('Vui lòng nhập đầy đủ thông tin thẻ cào để tiếp tục.');
            return;
        }
        submitPhoneCard();
        return;
    }

    // Handle QR code generation for bank transfer
    if (typeof QRCode === 'undefined') {
        showModal('Lỗi: Thư viện mã QR không được tải đúng cách. Vui lòng kiểm tra lại file qrcode.min.js.');
        return;
    }

    if (selectedType === 'specific' && (!childNameInput.value.trim() || !childCodeInput.value.trim())) {
        showModal('Vui lòng nhập đầy đủ thông tin tên bé và mã số để tiếp tục.');
        return;
    }

    generateAndDisplayQRCode();
}

function crc16(data) {
    let crc = 0xFFFF;
    for (let i = 0; i < data.length; i++) {
        crc ^= data.charCodeAt(i) << 8;
        for (let j = 0; j < 8; j++) {
            crc = (crc & 0x8000) ? (crc << 1) ^ 0x1021 : crc << 1;
        }
    }
    return ('0000' + (crc & 0xFFFF).toString(16).toUpperCase()).slice(-4);
}

function formatTLV(tag, value) {
    if (value === null || value === undefined || value === '') return '';
    const tagStr = tag.toString().padStart(2, '0');
    const valueStr = String(value);
    const lengthStr = valueStr.length.toString().padStart(2, '0');
    return `${tagStr}${lengthStr}${valueStr}`;
}

function generateVietQRContent(options) {
    const { bin, accountNo, info, amount } = options;
    const consumerInfo = formatTLV('00', bin) + formatTLV('01', accountNo);
    // Add service code for VietQR
    const serviceCode = formatTLV('02', 'QRIBFTTA');
    const merchantInfo = formatTLV('00', 'A000000727') + formatTLV('01', consumerInfo) + serviceCode;
    
    const dataParts = [
        formatTLV('00', '01'),
        formatTLV('01', amount ? '12' : '11'),
        formatTLV('38', merchantInfo),
        formatTLV('52', '0000'),
        formatTLV('53', '704'),
    ];
    if (amount) dataParts.push(formatTLV('54', String(amount)));
    dataParts.push(formatTLV('58', 'VN'));
    if (info) {
         const additionalData = formatTLV('08', info);
         dataParts.push(formatTLV('62', additionalData));
    }
    const dataToChecksum = dataParts.join('') + '6304';
    const checksum = crc16(dataToChecksum);
    return dataToChecksum + checksum;
}

function generateAndDisplayQRCode() {
    const selectedType = document.querySelector('input[name="donationType"]:checked').value;
    let transferContent = '';

    if (selectedType === 'general') {
        transferContent = 'Ung ho CLYT';
    } else {
        const name = childNameInput.value.trim();
        const code = childCodeInput.value.trim();
        const sanitizedName = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9 ]/g, '');
        const sanitizedCode = code.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9 ]/g, '');
        transferContent = `${sanitizedName} ${sanitizedCode}`.trim().substring(0, 50);
    }

    const qrContent = generateVietQRContent({
        bin: ACCOUNT_INFO.bin,
        accountNo: ACCOUNT_INFO.number,
        info: transferContent,
    });

    try {
        // Clear previous QR code if any
        qrCanvas.getContext('2d').clearRect(0, 0, qrCanvas.width, qrCanvas.height);
        
        QRCode.toCanvas(qrCanvas, qrContent, {
            width: 200,
            height: 200,
            margin: 2,
            color: { dark: '#15803d', light: '#ffffff' },
            errorCorrectionLevel: 'M'
        }, function(error) {
            if (error) {
                console.error('QR Code generation error:', error);
                showModal('Có lỗi xảy ra khi tạo mã QR. Vui lòng thử lại.');
            } else {
                showQRSection();
                scrollToQR();
            }
        });
    } catch (error) {
        console.error('QR Code generation error:', error);
        showModal('Có lỗi xảy ra khi tạo mã QR. Vui lòng thử lại.');
    }
}

function showQRSection() {
    qrSection.style.display = 'block';
    setTimeout(() => {
        qrSection.style.opacity = '1';
        qrSection.style.transform = 'translateY(0)';
    }, 10);
}

function hideQRSection() {
    qrSection.style.opacity = '0';
    qrSection.style.transform = 'translateY(20px)';
    setTimeout(() => {
        if(qrSection.style.opacity === '0'){
            qrSection.style.display = 'none';
        }
    }, 300);
}

function scrollToQR() {
    setTimeout(() => {
        qrSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 200);
}

function submitPhoneCard() {
    const provider = cardProviderInput.options[cardProviderInput.selectedIndex].text;
    const value = cardValueInput.options[cardValueInput.selectedIndex].text;
    const code = cardCodeInput.value.trim();
    const serial = cardSerialInput.value.trim();

    // In a real application, you would send this data to a server
    // For now, we'll just show a confirmation message
    const message = `Cảm ơn bạn đã ủng hộ!\n\nThông tin thẻ cào đã được ghi nhận:\n- Nhà mạng: ${provider}\n- Mệnh giá: ${value}\n- Mã thẻ: ${code}\n- Serial: ${serial}\n\nChúng tôi sẽ liên hệ với bạn sớm nhất để xác nhận.`;

    showModal(message);

    // Clear the form
    cardProviderInput.value = '';
    cardValueInput.value = '';
    cardCodeInput.value = '';
    cardSerialInput.value = '';
    updateGenerateButtonState();

    // TODO: In production, send this data to your backend server
    // Example:
    // fetch('/api/phonecard-donations', {
    //     method: 'POST',
    //     headers: { 'Content-Type': 'application/json' },
    //     body: JSON.stringify({ provider, value, code, serial })
    // });
}

function showModal(message) {
    modalMessage.textContent = message;
    modalOverlay.style.display = 'flex';
    setTimeout(() => {
        modalOverlay.style.opacity = '1';
        const modal = modalOverlay.querySelector('.modal');
        modal.style.transform = 'scale(1)';
        modal.style.opacity = '1';
        modalOK.focus();
    }, 10);
}

function hideModal() {
    const modal = modalOverlay.querySelector('.modal');
    modalOverlay.style.opacity = '0';
    modal.style.transform = 'scale(0.9)';
    modal.style.opacity = '0';
    setTimeout(() => {
        modalOverlay.style.display = 'none';
    }, 200);
}
