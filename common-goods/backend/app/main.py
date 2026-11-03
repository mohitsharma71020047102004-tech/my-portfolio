from __future__ import annotations

import os
import re
import sqlite3
from contextlib import asynccontextmanager, contextmanager
from datetime import UTC, datetime
from pathlib import Path
from typing import Annotated, Iterator
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Path as APIPath, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, field_validator

DATABASE_PATH = Path(os.environ.get("COMMON_GOODS_DB", Path(__file__).parents[2] / "store.db"))
FRONTEND_ORIGINS = os.environ.get(
    "COMMON_GOODS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
).split(",")

PRODUCTS: tuple[dict[str, object], ...] = (
    {
        "id": "mug-sunday",
        "name": "Sunday ceramic mug",
        "category": "Home",
        "price_cents": 2800,
        "description": "A slower kind of morning.",
        "tag": "Bestseller",
        "image_url": "https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=800&q=80",
        "alt_text": "Handmade ceramic mug on a light studio background",
        "featured": True,
    },
    {
        "id": "tote-everyday",
        "name": "The everyday tote",
        "category": "Accessories",
        "price_cents": 4200,
        "description": "Room for all the little things.",
        "tag": "Organic cotton",
        "image_url": "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=800&q=80",
        "alt_text": "Everyday canvas tote bag",
        "featured": True,
    },
    {
        "id": "vase-soft-form",
        "name": "Soft form vase",
        "category": "Home",
        "price_cents": 3600,
        "description": "For flowers or just because.",
        "tag": "Small batch",
        "image_url": "https://images.unsplash.com/photo-1578500494198-246f612d3b3d?auto=format&fit=crop&w=800&q=80",
        "alt_text": "Sculptural ceramic vase",
        "featured": True,
    },
    {
        "id": "candle-rituals",
        "name": "Little rituals candle",
        "category": "Everyday",
        "price_cents": 2400,
        "description": "Cedar, fig, and a deep breath.",
        "tag": "Hand poured",
        "image_url": "https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=800&q=80",
        "alt_text": "Warmly lit scented candle",
        "featured": True,
    },
    {
        "id": "cap-market",
        "name": "Sunday market cap",
        "category": "Accessories",
        "price_cents": 3200,
        "description": "An easy favorite, all week.",
        "tag": "Just in",
        "image_url": "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&w=800&q=80",
        "alt_text": "Classic cotton baseball cap",
        "featured": False,
    },
    {
        "id": "journal-slowdown",
        "name": "The slow-down journal",
        "category": "Everyday",
        "price_cents": 1900,
        "description": "A little space for your thoughts.",
        "tag": "Recycled paper",
        "image_url": "https://images.unsplash.com/photo-1531346878377-a5be20888e57?auto=format&fit=crop&w=800&q=80",
        "alt_text": "Open notebook with a pen",
        "featured": False,
    },
    {
        "id": "cushion-sunday",
        "name": "Sunday linen cushion",
        "category": "Home",
        "price_cents": 4800,
        "description": "Soft texture, softer landing.",
        "tag": "Linen blend",
        "image_url": "https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?auto=format&fit=crop&w=800&q=80",
        "alt_text": "Textured neutral linen cushion",
        "featured": False,
    },
    {
        "id": "watch-pocket",
        "name": "Pocket-sized essentials",
        "category": "Accessories",
        "price_cents": 2600,
        "description": "The things you reach for.",
        "tag": "Thoughtful pick",
        "image_url": "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80",
        "alt_text": "Minimal wristwatch",
        "featured": False,
    },
)


def connect_database() -> sqlite3.Connection:
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DATABASE_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA journal_mode = WAL")
    return connection


@contextmanager
def database_session() -> Iterator[sqlite3.Connection]:
    connection = connect_database()
    try:
        with connection:
            yield connection
    finally:
        connection.close()


def initialize_database() -> None:
    with database_session() as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS products (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
                description TEXT NOT NULL,
                tag TEXT NOT NULL,
                image_url TEXT NOT NULL,
                alt_text TEXT NOT NULL,
                featured INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS orders (
                id TEXT PRIMARY KEY,
                order_number TEXT NOT NULL UNIQUE,
                customer_name TEXT NOT NULL,
                customer_email TEXT NOT NULL,
                shipping_address TEXT NOT NULL,
                subtotal_cents INTEGER NOT NULL CHECK (subtotal_cents >= 0),
                status TEXT NOT NULL DEFAULT 'demo_confirmed',
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS order_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
                product_id TEXT NOT NULL REFERENCES products(id),
                product_name TEXT NOT NULL,
                unit_price_cents INTEGER NOT NULL,
                quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 20)
            );
            """
        )
        connection.executemany(
            """
            INSERT INTO products
                (id, name, category, price_cents, description, tag, image_url, alt_text, featured)
            VALUES
                (:id, :name, :category, :price_cents, :description, :tag, :image_url, :alt_text, :featured)
            ON CONFLICT(id) DO UPDATE SET
                name=excluded.name,
                category=excluded.category,
                price_cents=excluded.price_cents,
                description=excluded.description,
                tag=excluded.tag,
                image_url=excluded.image_url,
                alt_text=excluded.alt_text,
                featured=excluded.featured
            """,
            PRODUCTS,
        )


class Product(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    category: str
    price_cents: int
    description: str
    tag: str
    image_url: str
    alt_text: str
    featured: bool


class OrderItemInput(BaseModel):
    product_id: str = Field(min_length=1, max_length=80)
    quantity: int = Field(ge=1, le=20)


class OrderCreate(BaseModel):
    customer_name: str = Field(min_length=2, max_length=100)
    customer_email: str = Field(min_length=5, max_length=254)
    shipping_address: str = Field(min_length=8, max_length=300)
    items: list[OrderItemInput] = Field(min_length=1, max_length=30)

    @field_validator("customer_name")
    @classmethod
    def strip_customer_name(cls, value: str) -> str:
        normalized = value.strip()
        if len(normalized) < 2:
            raise ValueError("Enter at least 2 characters.")
        return normalized

    @field_validator("shipping_address")
    @classmethod
    def strip_shipping_address(cls, value: str) -> str:
        normalized = value.strip()
        if len(normalized) < 8:
            raise ValueError("Enter at least 8 characters.")
        return normalized

    @field_validator("customer_email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        normalized = value.strip().lower()
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", normalized):
            raise ValueError("Enter a valid email address.")
        return normalized


class OrderSummary(BaseModel):
    id: str
    order_number: str
    customer_name: str
    customer_email: str
    shipping_address: str
    subtotal_cents: int
    status: str
    created_at: str
    items: list[dict[str, object]]


@asynccontextmanager
async def lifespan(_: FastAPI):
    initialize_database()
    yield


app = FastAPI(
    title="Common Goods Store API",
    description="A portfolio demo API for product discovery and simulated checkout.",
    version="1.0.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in FRONTEND_ORIGINS if origin.strip()],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/api/health", tags=["System"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/products", response_model=list[Product], tags=["Products"])
def list_products(
    category: Annotated[str | None, Query(max_length=40)] = None,
    search: Annotated[str | None, Query(max_length=100)] = None,
    featured: bool | None = None,
) -> list[Product]:
    clauses: list[str] = []
    parameters: list[object] = []
    if category and category.lower() != "all":
        clauses.append("category = ? COLLATE NOCASE")
        parameters.append(category.strip())
    if search and search.strip():
        term = f"%{search.strip()}%"
        clauses.append("(name LIKE ? COLLATE NOCASE OR description LIKE ? COLLATE NOCASE OR category LIKE ? COLLATE NOCASE)")
        parameters.extend((term, term, term))
    if featured is not None:
        clauses.append("featured = ?")
        parameters.append(int(featured))
    where_clause = f" WHERE {' AND '.join(clauses)}" if clauses else ""
    with database_session() as connection:
        rows = connection.execute(
            f"SELECT * FROM products{where_clause} ORDER BY featured DESC, name ASC",
            parameters,
        ).fetchall()
    return [Product(**dict(row)) for row in rows]


def load_order(connection: sqlite3.Connection, order_id: str) -> OrderSummary:
    order = connection.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found.")
    items = connection.execute(
        "SELECT product_id, product_name, unit_price_cents, quantity FROM order_items WHERE order_id = ? ORDER BY id",
        (order_id,),
    ).fetchall()
    return OrderSummary(**dict(order), items=[dict(item) for item in items])


@app.post("/api/orders", response_model=OrderSummary, status_code=201, tags=["Orders"])
def create_order(order_input: OrderCreate) -> OrderSummary:
    combined_items: dict[str, int] = {}
    for item in order_input.items:
        combined_items[item.product_id] = combined_items.get(item.product_id, 0) + item.quantity
    if any(quantity > 20 for quantity in combined_items.values()):
        raise HTTPException(status_code=422, detail="A product quantity cannot exceed 20.")

    order_id = uuid4().hex
    order_number = f"CG-{uuid4().hex[:8].upper()}"
    created_at = datetime.now(UTC).isoformat()
    try:
        with database_session() as connection:
            placeholders = ",".join("?" for _ in combined_items)
            products = connection.execute(
                f"SELECT id, name, price_cents FROM products WHERE id IN ({placeholders})",
                list(combined_items),
            ).fetchall()
            product_by_id = {product["id"]: product for product in products}
            missing = set(combined_items) - product_by_id.keys()
            if missing:
                raise HTTPException(
                    status_code=404,
                    detail=f"Unknown product(s): {', '.join(sorted(missing))}.",
                )

            subtotal_cents = sum(
                int(product_by_id[product_id]["price_cents"]) * quantity
                for product_id, quantity in combined_items.items()
            )
            connection.execute(
                """
                INSERT INTO orders
                    (id, order_number, customer_name, customer_email, shipping_address, subtotal_cents, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 'demo_confirmed', ?)
                """,
                (
                    order_id,
                    order_number,
                    order_input.customer_name,
                    order_input.customer_email,
                    order_input.shipping_address,
                    subtotal_cents,
                    created_at,
                ),
            )
            connection.executemany(
                """
                INSERT INTO order_items (order_id, product_id, product_name, unit_price_cents, quantity)
                VALUES (?, ?, ?, ?, ?)
                """,
                [
                    (
                        order_id,
                        product_id,
                        product_by_id[product_id]["name"],
                        product_by_id[product_id]["price_cents"],
                        quantity,
                    )
                    for product_id, quantity in combined_items.items()
                ],
            )
            return load_order(connection, order_id)
    except sqlite3.Error as error:
        raise HTTPException(status_code=500, detail="Unable to save the order.") from error


@app.get("/api/orders/{order_id}", response_model=OrderSummary, tags=["Orders"])
def get_order(order_id: Annotated[str, APIPath(min_length=32, max_length=32)]) -> OrderSummary:
    with database_session() as connection:
        return load_order(connection, order_id)
