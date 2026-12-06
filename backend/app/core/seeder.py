from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.user import User
from app.models.venue import Venue


def seed_initial_data() -> None:
    with SessionLocal() as db:
        if db.query(User).count() > 0:
            # Pastikan akun vendor demo yang sudah ada memiliki profil rekening awal jika belum diisi
            vendor_jkt = (
                db.query(User).filter(User.email == "vendor@lithangs.id").first()
            )
            if vendor_jkt and not vendor_jkt.bank_account_number:
                vendor_jkt.bank_code = "BCA"
                vendor_jkt.bank_account_number = "1234567890"
                vendor_jkt.bank_account_name = "Budi Santoso"

            vendor_bali = (
                db.query(User).filter(User.email == "bali@lithangs.id").first()
            )
            if vendor_bali and not vendor_bali.bank_account_number:
                vendor_bali.bank_code = "BNI"
                vendor_bali.bank_account_number = "1122334455"
                vendor_bali.bank_account_name = "Andi Wijaya"

            db.commit()
            return

        vendor_jakarta = User(
            name="Budi Santoso (Jakarta Venues)",
            email="vendor@lithangs.id",
            phone="081234567890",
            password_hash=hash_password("password123"),
            role="vendor",
            bank_code="BCA",
            bank_account_number="1234567890",
            bank_account_name="Budi Santoso",
        )
        vendor_bali = User(
            name="I Made Putra (Uluwatu Estates)",
            email="bali@lithangs.id",
            phone="081298765432",
            password_hash=hash_password("password123"),
            role="vendor",
            bank_code="BNI",
            bank_account_number="1122334455",
            bank_account_name="Andi Wijaya",
        )
        customer_demo = User(
            name="Andi & Clara",
            email="customer@lithangs.id",
            phone="081311223344",
            password_hash=hash_password("password123"),
            role="customer",
        )
        db.add_all([vendor_jakarta, vendor_bali, customer_demo])
        db.flush()

        sample_venues = [
            Venue(
                owner_id=vendor_jakarta.id,
                name="Grand Ballroom Nusantara",
                location="Jakarta Selatan",
                capacity=800,
                base_price=85000000,
                description="Ballroom mewah bergaya klasik modern lengkap dengan chandelier kristal, area VIP, dan parkir luas.",
                image_url="https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=900&q=80",
            ),
            Venue(
                owner_id=vendor_jakarta.id,
                name="Taman Glasshouse Kemang",
                location="Kemang, Jakarta Selatan",
                capacity=300,
                base_price=55000000,
                description="Venue semi-outdoor dengan rumah kaca estetik dan taman tropis, ideal untuk intimate wedding.",
                image_url="https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=900&q=80",
            ),
            Venue(
                owner_id=vendor_bali.id,
                name="Villa Cliffside Uluwatu",
                location="Badung, Bali",
                capacity=150,
                base_price=120000000,
                description="Pemandangan tebing dan Samudra Hindia saat sunset, termasuk area resepsi tepi kolam renang.",
                image_url="https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=900&q=80",
            ),
        ]
        db.add_all(sample_venues)
        db.commit()
