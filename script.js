// --- KONFIGURATSIYA VA HOLAT ---
const DB_KEY = 'neonBankData';
const THEME_KEY = 'neonTheme';

// Boshlang'ich ma'lumotlar (Agar xotira bo'sh bo'lsa)
const defaultData = {
    user: {
        name: 'Admin User',
        username: 'admin',
        password: '1234'
    },
    balance: 15000000,
    cardNumber: '8600 5544 3322 8899',
    transactions: [
        { id: 1, type: 'income', title: 'Oylik maosh', amount: 5000000, date: '2023-10-01' },
        { id: 2, type: 'expense', title: 'Internet to\'lovi', amount: 120000, date: '2023-10-02' },
        { id: 3, type: 'expense', title: 'Do\'kon', amount: 350000, date: '2023-10-05' }
    ]
};

let appData = JSON.parse(localStorage.getItem(DB_KEY)) || defaultData;
let currentFilter = 'all';
let modalAction = ''; // 'add' yoki 'withdraw'

// --- DOM ELEMENTLAR ---
const loader = document.getElementById('loader');
const loginSection = document.getElementById('login-section');
const appWrapper = document.getElementById('app-wrapper');
const toast = document.getElementById('toast');

// --- INITIALIZATION ---
window.addEventListener('load', () => {
    // Loading animatsiyasi
    setTimeout(() => {
        loader.style.opacity = '0';
        setTimeout(() => {
            loader.style.display = 'none';
            checkAuth();
        }, 500);
    }, 1500);

    loadTheme();
});

// --- AUTH TIZIMI ---
function checkAuth() {
    const session = sessionStorage.getItem('neonSession');
    if (session === 'active') {
        showApp();
    } else {
        loginSection.classList.remove('hidden');
        appWrapper.classList.add('hidden');
    }
}

document.getElementById('login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const u = document.getElementById('login-user').value.trim();
    const p = document.getElementById('login-pass').value.trim();

    if (u === appData.user.username && p === appData.user.password) {
        sessionStorage.setItem('neonSession', 'active');
        showToast('Xush kelibsiz, Tizimga muvaffaqiyatli kirdingiz!', 'success');
        showApp();
    } else {
        showToast('Login yoki parol noto\'g\'ri!', 'error');
    }
});

function logout() {
    sessionStorage.removeItem('neonSession');
    location.reload();
}

function showApp() {
    loginSection.classList.add('hidden');
    appWrapper.classList.remove('hidden');
    updateUI();
    navigate('dashboard');
}

// --- NAVIGATSIYA ---
function navigate(pageId) {
    // Sahifalarni yashirish
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    
    // Tanlangan sahifani ochish
    document.getElementById(pageId).classList.add('active');
    
    // Sidebar aktiv holati
    const activeNav = document.querySelector(`.nav-item[data-target="${pageId}"]`);
    if(activeNav) activeNav.classList.add('active');

    // Sarlavhani o'zgartirish
    const titles = {
        'dashboard': 'Asosiy Panel',
        'transfer': 'Pul O\'tkazish',
        'history': 'Operatsiyalar Tarixi',
        'profile': 'Foydalanuvchi Profili'
    };
    document.getElementById('page-title').innerText = titles[pageId];

    if(pageId === 'history') renderHistory();
}

document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
        e.preventDefault();
        navigate(item.dataset.target);
    });
});

// --- UI YANGILASH ---
function updateUI() {
    // Balansni yangilash (Animatsiya bilan)
    animateValue(document.querySelector('.balance-display'), appData.balance);
    
    // Header va Profil ma'lumotlari
    document.getElementById('header-username').innerText = appData.user.name.split(' ')[0];
    document.getElementById('profile-name-display').innerText = appData.user.name;
    document.getElementById('p-name').value = appData.user.name;
    
    // So'nggi operatsiyalar (Dashboard uchun)
    renderRecent();
}

function animateValue(obj, end) {
    let start = 0;
    const duration = 1500;
    let startTimestamp = null;
    
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const currentVal = Math.floor(progress * end);
        obj.innerHTML = currentVal.toLocaleString('uz-UZ') + " UZS";
        if (progress < 1) {
            window.requestAnimationFrame(step);
        }
    };
    window.requestAnimationFrame(step);
}

function renderRecent() {
    const list = document.getElementById('recent-list');
    list.innerHTML = '';
    const recent = appData.transactions.slice(0, 3);
    
    if(recent.length === 0) {
        list.innerHTML = '<p style="text-align:center; color:#666;">Harakatlar yo\'q</p>';
        return;
    }

    recent.forEach(t => {
        list.appendChild(createTransactionItem(t, false));
    });
}

function createTransactionItem(t, showDelete) {
    const div = document.createElement('div');
    div.className = 'transaction-item';
    
    const isIncome = t.type === 'income';
    const icon = isIncome ? 'fa-arrow-down' : 'fa-arrow-up';
    const colorClass = isIncome ? 'plus' : 'minus';
    const sign = isIncome ? '+' : '-';

    div.innerHTML = `
        <div class="t-left">
            <div class="t-icon"><i class="fas ${icon}"></i></div>
            <div>
                <h4>${t.title}</h4>
                <small style="color:#666">${t.date}</small>
            </div>
        </div>
        <div style="display:flex; align-items:center;">
            <div class="t-amount ${colorClass}">${sign} ${t.amount.toLocaleString('uz-UZ')}</div>
            ${showDelete ? `<i class="fas fa-trash delete-btn" onclick="deleteTransaction(${t.id})"></i>` : ''}
        </div>
    `;
    return div;
}

// --- OPERATSIYALAR (MANTIQ) ---

// 1. O'tkazma
document.getElementById('transfer-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const card = document.getElementById('t-card').value;
    const amount = parseInt(document.getElementById('t-amount').value);

    if(card.length < 16) {
        showToast('Karta raqami noto\'g\'ri!', 'error');
        return;
    }
    if(amount > appData.balance || amount <= 0) {
        showToast('Mablag\' yetarli emas yoki summa noto\'g\'ri!', 'error');
        return;
    }

    // Amaliyotni bajarish
    processTransaction('expense', `O'tkazma: ${card.slice(-4)}`, amount);
    document.getElementById('transfer-form').reset();
    navigate('dashboard');
    showToast('Pul muvaffaqiyatli o\'tkazildi!', 'success');
});

// 2. Modal (Kiritish/Yechish)
function openModal(action) {
    modalAction = action;
    const modal = document.getElementById('modal-overlay');
    const title = document.getElementById('modal-title');
    title.innerText = action === 'add' ? 'Hisobni To\'ldirish' : 'Pul Yechish';
    modal.classList.remove('hidden');
    document.getElementById('modal-amount').value = '';
    document.getElementById('modal-amount').focus();
}

function closeModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
}

function confirmTransaction() {
    const amount = parseInt(document.getElementById('modal-amount').value);
    if(!amount || amount <= 0) {
        showToast('Summa kiriting!', 'error');
        return;
    }

    if(modalAction === 'add') {
        processTransaction('income', 'Hisobni to\'ldirish', amount);
        showToast('Hisob to\'ldirildi!', 'success');
    } else {
        if(amount > appData.balance) {
            showToast('Mablag\' yetarli emas!', 'error');
            return;
        }
        processTransaction('expense', 'Naqd pul yechish', amount);
        showToast('Pul yechildi!', 'success');
    }
    closeModal();
}

// Umumiy operatsiya funksiyasi
function processTransaction(type, title, amount) {
    const newTx = {
        id: Date.now(),
        type: type,
        title: title,
        amount: amount,
        date: new Date().toLocaleDateString()
    };

    if(type === 'income') {
        appData.balance += amount;
    } else {
        appData.balance -= amount;
    }

    appData.transactions.unshift(newTx); // Ro'yxat boshiga qo'shish
    saveData();
    updateUI();
}

// 3. Tarix sahifasi
function renderHistory() {
    const list = document.getElementById('full-history-list');
    list.innerHTML = '';
    
    let filtered = appData.transactions;
    if(currentFilter !== 'all') {
        filtered = appData.transactions.filter(t => t.type === currentFilter);
    }

    if(filtered.length === 0) {
        list.innerHTML = '<p style="text-align:center; padding:20px; color:#666;">Ma\'lumot topilmadi</p>';
        return;
    }

    filtered.forEach(t => {
        list.appendChild(createTransactionItem(t, true));
    });
}

function filterHistory(type) {
    currentFilter = type;
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    event.target.classList.add('active');
    renderHistory();
}

function deleteTransaction(id) {
    if(confirm('Rostdan ham o\'chirmoqchimisiz?')) {
        const tx = appData.transactions.find(t => t.id === id);
        if(tx) {
            // Balansni qaytarish (agar o'chirilsa)
            if(tx.type === 'income') appData.balance -= tx.amount;
            else appData.balance += tx.amount;

            appData.transactions = appData.transactions.filter(t => t.id !== id);
            saveData();
            updateUI();
            renderHistory();
            showToast('Operatsiya o\'chirildi', 'success');
        }
    }
}

// 4. Profil
document.getElementById('profile-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const newName = document.getElementById('p-name').value;
    const newPass = document.getElementById('p-pass').value;

    appData.user.name = newName;
    if(newPass) appData.user.password = newPass;

    saveData();
    updateUI();
    showToast('Profil yangilandi!', 'success');
});

// --- YORDAMCHI FUNKSIYALAR ---
function saveData() {
    localStorage.setItem(DB_KEY, JSON.stringify(appData));
}

function showToast(msg, type) {
    const t = document.getElementById('toast');
    const msgSpan = document.getElementById('toast-msg');
    const icon = t.querySelector('i');
    
    msgSpan.innerText = msg;
    t.className = `toast show ${type}`;
    icon.className = type === 'error' ? 'fas fa-exclamation-triangle' : 'fas fa-check-circle';
    
    setTimeout(() => {
        t.classList.remove('show');
    }, 3000);
}

// Mavzu (Theme) o'zgartirish (Hozircha faqat tugma bor, CSS da kengaytirish mumkin)
function toggleTheme() {
    // Kelajakda Light mode qo'shish uchun joy
    showToast('Hozircha faqat Cyberpunk rejimi mavjud!', 'success');
}

function loadTheme() {
    // LocalStorage dan tema yuklash logikasi
}