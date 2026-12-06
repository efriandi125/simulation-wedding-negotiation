from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker

from app.core.config import settings

engine = create_engine(
    settings.DATABASE_URL,
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=20,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def ensure_schema_columns() -> None:
    """Tambahkan kolom baru secara idempoten jika tabel sudah ada sebelumnya."""
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    is_pg = engine.dialect.name == "postgresql"
    ts_type = "TIMESTAMPTZ" if is_pg else "TIMESTAMP"

    if "users" in tables:
        user_cols = {c["name"] for c in inspector.get_columns("users")}
        user_migrations = [
            ("bank_code", "VARCHAR(30)"),
            ("bank_account_number", "VARCHAR(50)"),
            ("bank_account_name", "VARCHAR(150)"),
        ]
        with engine.begin() as conn:
            for col_name, col_type in user_migrations:
                if col_name not in user_cols:
                    conn.execute(
                        text(f"ALTER TABLE users ADD COLUMN {col_name} {col_type}")
                    )

    if "venues" in tables:
        venue_cols = {c["name"] for c in inspector.get_columns("venues")}
        if "is_active" not in venue_cols:
            with engine.begin() as conn:
                conn.execute(
                    text("ALTER TABLE venues ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE")
                )

    if "bookings" in tables:
        booking_cols = {c["name"] for c in inspector.get_columns("bookings")}
        booking_migrations = [
            ("payment_status", "VARCHAR(30) NOT NULL DEFAULT 'UNPAID'"),
            ("paid_amount", "BIGINT NOT NULL DEFAULT 0"),
            ("dp_percentage", "INTEGER"),
            ("dp_transaction_id", "VARCHAR(80)"),
            ("dp_paid_at", ts_type),
            ("payment_transaction_id", "VARCHAR(80)"),
            ("payment_description", "TEXT"),
            ("payment_message", "VARCHAR(255)"),
            ("paid_at", ts_type),
        ]
        with engine.begin() as conn:
            for col_name, col_type in booking_migrations:
                if col_name not in booking_cols:
                    conn.execute(
                        text(f"ALTER TABLE bookings ADD COLUMN {col_name} {col_type}")
                    )
            # Sinkronkan paid_amount untuk data lama yang sudah berstatus PAID
            conn.execute(
                text(
                    "UPDATE bookings SET paid_amount = COALESCE(final_price, current_offer_price, 0) "
                    "WHERE payment_status = 'PAID' AND paid_amount = 0"
                )
            )


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
