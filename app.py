from flask import Flask, render_template, request, jsonify
from pymongo import MongoClient
from bson.objectid import ObjectId
from dotenv import load_dotenv
from bson.errors import InvalidId
import os

# Завантаження налаштувань
load_dotenv()
app = Flask(__name__)

# Підключення до MongoDB
mongo_uri = os.getenv("MONGO_URI")
db_name = os.getenv("MONGO_DB", "bookshelf")

if not mongo_uri:
  raise RuntimeError("Не задано MONGO_URI у файлі .env")

client = MongoClient(mongo_uri)
db = client[db_name]
books_collection = db["books"]

# Перевірка підключення
client.admin.command("ping")
print("Connected to MongoDB successfully!")

# Перетворення документа MongoDB у JSON
def serialize_book(book):
    book["_id"] = str(book["_id"])
    return book

# Головна сторінка
@app.route("/")
def index():
    return render_template("index.html")

# Панель адміністратора
@app.route("/admin")
def admin():
    return render_template("admin.html")

# Отримання книг з фільтрацією
@app.route("/api/books", methods=["GET"])
def get_books():
    query = {}

    search = request.args.get("search", "").strip()
    genre = request.args.get("genre", "").strip()
    year = request.args.get("year", "").strip()
    sort = request.args.get("sort", "title")

    if search:
        query["$or"] = [
            {"title": {"$regex": search, "$options": "i"}},
            {"author": {"$regex": search, "$options": "i"}}
        ]

    if genre:
        query["genre"] = genre

    if year:
        try:
            query["year"] = int(year)
        except ValueError:
            return jsonify({"error": "Invalid year"}), 400

    sort_options = {
        "title": ("title", 1),
        "year_asc": ("year", 1),
        "year_desc": ("year", -1)
    }

    sort_field, sort_order = sort_options.get(
        sort, ("title", 1)
    )

    books = books_collection.find(query).sort(
        sort_field, sort_order
    )

    return jsonify([serialize_book(book) for book in books])

# Отримання окремої книги
@app.route("/api/books/<book_id>", methods=["GET"])
def get_book(book_id):
    try:
        book = books_collection.find_one(
            {"_id": ObjectId(book_id)}
        )
    except InvalidId:
        return jsonify({"error": "Invalid book ID"}), 400

    if not book:
        return jsonify({"error": "Book not found"}), 404

    return jsonify(serialize_book(book))

# Додавання книги
@app.route("/api/books", methods=["POST"])
def add_book():
    data = request.get_json()

    if not data:
        return jsonify({"error": "No data provided"}), 400

    title = data.get("title", "").strip()
    author = data.get("author", "").strip()
    genre = data.get("genre", "").strip()
    description = data.get("description", "").strip()
    cover = data.get("cover", "").strip()

    if not title or not author or not genre:
        return jsonify({
            "error": "Title, author and genre are required"
        }), 400

    try:
        year = int(data.get("year"))
    except (ValueError, TypeError):
        return jsonify({"error": "Invalid year"}), 400

    book = {
        "title": title,
        "author": author,
        "genre": genre,
        "year": year,
        "description": description,
        "cover": cover,
        "available": bool(data.get("available", True))
    }

    result = books_collection.insert_one(book)
    book["_id"] = str(result.inserted_id)

    return jsonify({
        "message": "Book added successfully",
        "book": book
    }), 201

# Редагування книги
@app.route("/api/books/<book_id>", methods=["PUT"])
def update_book(book_id):
    data = request.get_json()

    if not data:
        return jsonify({"error": "No data provided"}), 400

    try:
        year = int(data.get("year"))
    except (ValueError, TypeError):
        return jsonify({"error": "Invalid year"}), 400

    title = data.get("title", "").strip()
    author = data.get("author", "").strip()
    genre = data.get("genre", "").strip()

    if not title or not author or not genre:
        return jsonify({
            "error": "Title, author and genre are required"
        }), 400

    updated_data = {
        "title": title,
        "author": author,
        "genre": genre,
        "year": year,
        "description": data.get("description", "").strip(),
        "cover": data.get("cover", "").strip(),
        "available": bool(data.get("available", True))
    }

    try:
        result = books_collection.update_one(
            {"_id": ObjectId(book_id)},
            {"$set": updated_data}
        )
    except InvalidId:
        return jsonify({"error": "Invalid book ID"}), 400

    if result.matched_count == 0:
        return jsonify({"error": "Book not found"}), 404

    return jsonify({"message": "Book updated successfully"})

# Видалення книги
@app.route("/api/books/<book_id>", methods=["DELETE"])
def delete_book(book_id):
    try:
        result = books_collection.delete_one(
            {"_id": ObjectId(book_id)}
        )
    except InvalidId:
        return jsonify({"error": "Invalid book ID"}), 400

    if result.deleted_count == 0:
        return jsonify({"error": "Book not found"}), 404

    return jsonify({"message": "Book deleted successfully"})

# Статистика бібліотеки
@app.route("/api/stats", methods=["GET"])
def get_stats():
    total = books_collection.count_documents({})

    authors = len(books_collection.distinct("author"))
    genres = len(books_collection.distinct("genre"))
    available = books_collection.count_documents(
        {"available": True}
    )

    return jsonify({
        "total": total,
        "authors": authors,
        "genres": genres,
        "available": available
    })

if __name__ == "__main__":
    app.run(debug=True)