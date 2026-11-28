const API_URL = "/api/books";

// Завантаження книг
async function loadBooks() {
    const container = document.getElementById("booksList");

    if (!container) return;

    const search = document.getElementById("searchInput").value;
    const genre = document.getElementById("genreFilter").value;
    const year = document.getElementById("yearFilter").value;
    const sort = document.getElementById("sortFilter").value;

    const params = new URLSearchParams();

    if (search) params.append("search", search);
    if (genre) params.append("genre", genre);
    if (year) params.append("year", year);

    params.append("sort", sort);

    try {
        const response = await fetch(`${API_URL}?${params}`);

        if (!response.ok) {
            throw new Error("Не вдалося завантажити книги");
        }

        const books = await response.json();

        container.innerHTML = "";

        if (books.length === 0) {
            container.innerHTML = "<p>Книг не знайдено.</p>";
            return;
        }

        books.forEach(book => {
            const card = document.createElement("div");
            card.className = "book-card";

            const image = document.createElement("img");
            image.src = book.cover || "https://placehold.co/300x400?text=Book";
            image.alt = book.title;
            image.onerror = () => {
                image.src = "https://placehold.co/300x400?text=Book";
            };

            const content = document.createElement("div");
            content.className = "book-info";

            const title = document.createElement("h3");
            title.textContent = book.title;

            const author = document.createElement("p");
            author.textContent = "Автор: " + book.author;

            const genreText = document.createElement("p");
            genreText.textContent = "Жанр: " + book.genre;

            const yearText = document.createElement("p");
            yearText.textContent = "Рік: " + book.year;

            const status = document.createElement("span");
            status.className = book.available ? "available" : "unavailable";
            status.textContent = book.available ? "Доступна" : "Недоступна";

            const description = document.createElement("p");
            description.textContent = book.description || "Опис відсутній";

            content.append(
                title, author, genreText, yearText,
                status, description
            );

            card.append(image, content);
            container.appendChild(card);
        });

    } catch (error) {
        container.textContent = error.message;
    }
}


// Скидання фільтрів
function resetFilters() {
    document.getElementById("searchInput").value = "";
    document.getElementById("genreFilter").value = "";
    document.getElementById("yearFilter").value = "";
    document.getElementById("sortFilter").value = "title";

    loadBooks();
}


// Отримання статистики
async function loadStats() {
    try {
        const response = await fetch("/api/stats");

        if (!response.ok) {
            throw new Error("Не вдалося отримати статистику");
        }

        const stats = await response.json();

        document.getElementById("totalBooks").textContent = stats.total;
        document.getElementById("totalAuthors").textContent = stats.authors;
        document.getElementById("totalGenres").textContent = stats.genres;
        document.getElementById("availableBooks").textContent = stats.available;

    } catch (error) {
        console.error(error);
    }
}


// Отримання списку книг для адміністратора
async function loadAdminBooks() {
    const table = document.getElementById("adminBooksList");

    if (!table) return;

    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Не вдалося завантажити книги");
        }

        const books = await response.json();

        table.innerHTML = "";

        if (books.length === 0) {
            table.innerHTML = `
                <tr><td colspan="6">Бібліотека поки порожня</td></tr>
            `;
            return;
        }

        books.forEach(book => {
            const row = document.createElement("tr");

            const values = [
                book.title,
                book.author,
                book.genre,
                book.year,
                book.available ? "Доступна" : "Недоступна"
            ];

            values.forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.appendChild(cell);
            });

            const actions = document.createElement("td");

            const editButton = document.createElement("button");
            editButton.textContent = "Редагувати";
            editButton.className = "btn btn-small";
            editButton.onclick = () => editBook(book);

            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Видалити";
            deleteButton.className = "btn btn-danger btn-small";
            deleteButton.onclick = () => deleteBook(book._id);

            actions.append(editButton, deleteButton);
            row.appendChild(actions);

            table.appendChild(row);
        });

    } catch (error) {
        table.innerHTML = `
            <tr><td colspan="6">${error.message}</td></tr>
        `;
    }
}


// Додавання та редагування книги
document.getElementById("bookForm")?.addEventListener(
    "submit", async function(event) {

    event.preventDefault();

    const id = document.getElementById("bookId").value;

    const book = {
        title: document.getElementById("title").value.trim(),
        author: document.getElementById("author").value.trim(),
        genre: document.getElementById("genre").value,
        year: document.getElementById("year").value,
        description: document.getElementById("description").value.trim(),
        cover: document.getElementById("cover").value.trim(),
        available: document.getElementById("available").checked
    };

    try {
        const response = await fetch(
            id ? `${API_URL}/${id}` : API_URL,
            {
                method: id ? "PUT" : "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(book)
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Помилка збереження");
        }

        alert(id ? "Книгу оновлено!" : "Книгу додано!");

        resetForm();
        loadAdminBooks();
        loadStats();

    } catch (error) {
        alert(error.message);
    }
});


// Заповнення форми для редагування
function editBook(book) {
    document.getElementById("bookId").value = book._id;
    document.getElementById("title").value = book.title;
    document.getElementById("author").value = book.author;
    document.getElementById("genre").value = book.genre;
    document.getElementById("year").value = book.year;
    document.getElementById("description").value = book.description || "";
    document.getElementById("cover").value = book.cover || "";
    document.getElementById("available").checked = book.available;

    document.getElementById("formTitle").textContent = "Редагувати книгу";

    window.scrollTo({ top: 0, behavior: "smooth" });
}


// Видалення книги
async function deleteBook(id) {
    if (!confirm("Ви дійсно хочете видалити цю книгу?")) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: "DELETE"
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Помилка видалення");
        }

        alert("Книгу видалено!");

        loadAdminBooks();
        loadStats();

    } catch (error) {
        alert(error.message);
    }
}


// Очищення форми
function resetForm() {
    document.getElementById("bookForm").reset();
    document.getElementById("bookId").value = "";
    document.getElementById("formTitle").textContent = "Додати нову книгу";
}


// Ініціалізація сторінок
document.addEventListener("DOMContentLoaded", function() {

    if (document.body.dataset.page === "catalog") {
        loadBooks();

        document.getElementById("searchInput")
            .addEventListener("input", loadBooks);
    }

    if (document.body.dataset.page === "admin") {
        loadAdminBooks();
        loadStats();
    }

});