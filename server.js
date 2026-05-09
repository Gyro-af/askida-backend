const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json()); 

const db = mysql.createConnection({
    host: "mysql-28c115d3-ceyhunkara132-cf57.k.aivencloud.com",
    user: "avnadmin",
    password: process.env.DB_PASSWORD,
    port: 12205,
    database: "defaultdb",
    ssl: {
        rejectUnauthorized: false
    }
});
db.connect(err => {
    if (err) console.error("Veritabanı Hatası:", err);
    else console.log("MySQL Bağlantısı Başarılı! ✅");
});

// KAYIT OL (Telefon eklendi)
app.post('/api/kayit', (req, res) => {
    const { kullanici_adi, sifre, telefon } = req.body;
    const sql = "INSERT INTO kullanicilar (kullanici_adi, sifre, telefon, rol) VALUES (?, ?, ?, 'user')";
    db.query(sql, [kullanici_adi, sifre, telefon], (err, result) => {
        if (err) return res.status(500).json({ hata: "Bu kullanıcı adı alınmış olabilir." });
        res.status(200).json({ mesaj: "Kayıt başarılı!" });
    });
});

// GİRİŞ YAP
app.post('/api/giris', (req, res) => {
    const { kullanici_adi, sifre } = req.body;
    const sql = "SELECT * FROM kullanicilar WHERE kullanici_adi = ? AND sifre = ?";
    db.query(sql, [kullanici_adi, sifre], (err, result) => {
        if (err) return res.status(500).json({ hata: "Veritabanı hatası" });
        if (result.length > 0) res.status(200).json({ mesaj: "Giriş başarılı", rol: result[0].rol });
        else res.status(401).json({ hata: "Hatalı kullanıcı adı veya şifre" });
    });
});

// İLANLARI GETİR (Sondan başa)
app.get('/api/ilanlar', (req, res) => {
    const sql = "SELECT * FROM ilanlar WHERE durum = 'aktif' ORDER BY id DESC";
    db.query(sql, (err, data) => {
        if (err) return res.status(500).json(err);
        return res.json(data);
    });
});

// İLAN EKLE (Şehir eklendi)
app.post('/api/ilan-ekle', (req, res) => {
    const { kullanici_adi, baslik, aciklama, kategori, satis_turu, fiyat, sehir } = req.body;
    const sql = "INSERT INTO ilanlar (kullanici_adi, baslik, aciklama, kategori, satis_turu, fiyat, sehir) VALUES (?, ?, ?, ?, ?, ?, ?)";
    db.query(sql, [kullanici_adi, baslik, aciklama, kategori, satis_turu, fiyat, sehir], (err, result) => {
        if (err) return res.status(500).json({ hata: "İlan eklenemedi" });
        res.status(200).json({ mesaj: "İlan başarıyla eklendi!" });
    });
});

// ADMİN İÇİN İLAN SİL
app.delete('/api/ilan-sil/:id', (req, res) => {
    const { id } = req.params;
    const sql = "DELETE FROM ilanlar WHERE id = ?";
    db.query(sql, [id], (err, result) => {
        if (err) return res.status(500).json({ hata: "Silinemedi" });
        res.status(200).json({ mesaj: "İlan başarıyla kaldırıldı!" });
    });
});

// TALEP ET
app.post('/api/talep', (req, res) => {
    const { talep_eden, ilan_id } = req.body;
    const sql = "INSERT INTO talepler (ilan_id, talep_eden_isim) VALUES (?, ?)";
    db.query(sql, [ilan_id, talep_eden], (err, result) => {
        if (err) return res.status(500).json({ hata: "Kaydedilemedi" });
        res.status(200).json({ mesaj: "Talep işlendi!" });
    });
});

// BANA GELEN TALEPLERİ GETİR (Telefon numarası ile birlikte çekiyoruz)
app.get('/api/talepler/:kullanici_adi', (req, res) => {
    const { kullanici_adi } = req.params;
    const sql = `
        SELECT t.id as talep_id, t.talep_eden_isim, i.baslik, i.satis_turu, i.id as ilan_id, k.telefon as alici_telefon
        FROM talepler t 
        JOIN ilanlar i ON t.ilan_id = i.id 
        JOIN kullanicilar k ON t.talep_eden_isim = k.kullanici_adi
        WHERE i.kullanici_adi = ? AND i.durum = 'aktif'
    `;
    db.query(sql, [kullanici_adi], (err, data) => {
        if (err) return res.status(500).json(err);
        return res.json(data);
    });
});

// TALEBİ CEVAPLA
app.post('/api/talep-cevapla', (req, res) => {
    const { talep_id, ilan_id, islem } = req.body;
    if (islem === 'onayla') {
        db.query("UPDATE ilanlar SET durum = 'pasif' WHERE id = ?", [ilan_id]);
    }
    db.query("DELETE FROM talepler WHERE id = ?", [talep_id], (err, result) => {
        if (err) return res.status(500).json({ hata: "Hata oluştu" });
        res.status(200).json({ mesaj: "İşlem tamamlandı!" });
    });
});
// MESAJ GÖNDER
app.post('/api/mesaj-gonder', (req, res) => {
    const { gonderen, alici, mesaj } = req.body;
    const sql = "INSERT INTO mesajlar (gonderen, alici, mesaj) VALUES (?, ?, ?)";
    db.query(sql, [gonderen, alici, mesaj], (err, result) => {
        if (err) return res.status(500).json({ hata: "Mesaj gönderilemedi" });
        res.status(200).json({ mesaj: "Gönderildi!" });
    });
});

// KİŞİLER ARASI MESAJLARI GETİR
app.get('/api/mesajlar/:kullanici1/:kullanici2', (req, res) => {
    const { kullanici1, kullanici2 } = req.params;
    const sql = `
        SELECT * FROM mesajlar 
        WHERE (gonderen = ? AND alici = ?) OR (gonderen = ? AND alici = ?) 
        ORDER BY tarih ASC
    `;
    db.query(sql, [kullanici1, kullanici2, kullanici2, kullanici1], (err, data) => {
        if (err) return res.status(500).json(err);
        return res.json(data);
    });
});
// Eski hali: const PORT = 3000;
const PORT = process.env.PORT || 3000; // Render kendi portunu verecek, bulamazsa 3000 yapacak.

app.listen(PORT, () => {
    console.log(`🚀 Motor ${PORT} portunda başarıyla çalışıyor!`);
});