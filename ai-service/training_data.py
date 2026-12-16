TRAINING_SAMPLES = [
# check_order_status
("halo mau cek status pesanan saya", "check_order_status"),
("sudah sampai mana paket saya ya", "check_order_status"),
("minta nomor resi pengiriman dong", "check_order_status"),
("kapan barang pesanan dikirim", "check_order_status"),
("lacak pengiriman order kemarin", "check_order_status"),

# check_order_status
("halo mau cek status pesanan saya", "check_order_status"),
("sudah sampai mana paket saya ya", "check_order_status"),
("minta nomor resi pengiriman dong", "check_order_status"),
("kapan barang pesanan dikirim", "check_order_status"),
("lacak pengiriman order kemarin", "check_order_status"),
("tracking paket belum update", "check_order_status"),
("cek ongkir dan estimasi sampai", "check_order_status"),
("pesanan nomor inv 123 sudah diproses?", "check_order_status"),

# request_refund
("saya mau ajukan refund dana", "request_refund"),
("tolong batalkan pesanan dan kembalikan uang saya", "request_refund"),
("bagaimana cara retur barang dan pengembalian dana", "request_refund"),
("transaksi gagal tapi saldo terpotong minta refund", "request_refund"),
("cancel orderan saya yang barusan", "request_refund"),
("uang kembali berapa hari prosesnya", "request_refund"),
("mau tukar barang atau pengembalian dana", "request_refund"),
("ajukan pembatalan transaksi kemarin", "request_refund"),

# complaint_escalation
("barang yang datang rusak dan pecah", "complaint_escalation"),
("saya sangat kecewa dengan pelayanan toko ini", "complaint_escalation"),
("pengiriman lambat sekali sudah seminggu tidak jelas", "complaint_escalation"),
("produk tidak sesuai deskripsi saya mau komplain", "complaint_escalation"),
("tolong sambungkan ke admin atau customer service manusia", "complaint_escalation"),
("kenapa responnya lama banget sih", "complaint_escalation"),
("barang cacat produksi tolong tanggung jawab", "complaint_escalation"),
("mau bicara langsung dengan agen", "complaint_escalation"),

# greeting
("halo selamat pagi", "greeting"),
("hai admin permisi mau tanya", "greeting"),
("selamat siang kak", "greeting"),
("halo sore", "greeting"),
("selamat malam min", "greeting"),
("permisi kak", "greeting"),
("p halo", "greeting"),
("hi there", "greeting"),

# general_inquiry
("jam operasional toko buka sampai jam berapa", "general_inquiry"),
("apakah produk ini masih ready stok", "general_inquiry"),
("metode pembayaran apa saja yang tersedia", "general_inquiry"),
("bisa bayar pakai transfer bank atau ewallet?", "general_inquiry"),
("ada promo atau diskon hari ini", "general_inquiry"),
("lokasi toko fisiknya dimana ya", "general_inquiry"),
("terima kasih banyak infonya", "general_inquiry"),
("oke siap makasih ya kak", "general_inquiry"),
]

INTENT_REPLIES = {
    "check_order_status": "Terima kasih! Model ML mendeteksi pertanyaan pelacakan pesanan. Mohon cantumkan nomor invoice atau resi Anda agar segera kami cek.",
    "request_refund": "Permintaan pembatalan atau pengembalian dana (refund) telah dikenali oleh sistem AI. Agen kami akan memverifikasi transaksi Anda.",
    "complaint_escalation": "Mohon maaf atas ketidaknyamanan yang Anda alami. Sistem AI memprioritaskan percakapan ini untuk segera ditangani agen manusia.",
    "greeting": "Halo! Selamat datang di layanan bantuan omnichannel kami. Ada yang bisa asisten AI bantu hari ini?",
    "general_inquiry": "Terima kasih telah menghubungi kami! Pertanyaan Anda sudah dicatat oleh asisten AI. Ada detail lain yang bisa kami bantu?",
}
