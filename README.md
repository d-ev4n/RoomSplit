# RoomSplit

**Split anything, with anyone.**

RoomSplit is a full-stack expense-sharing application
designed to simplify shared expenses among friends,
roommates, families and travel groups.

## Features

- User registration, login and logout
- Token-based authentication
- Private expense groups
- Create and delete expense groups
- Group member management
- Expense categorization
- Edit and delete expenses
- Automatic equal expense splitting
- Automatic balance calculations
- Settlement recommendations
- Mark repayments as paid
- Repayment history
- Responsive dark-themed interface
- Environment-based secret key configuration

## Technology Stack

- **Frontend:** React, Vite, CSS
- **Backend:** Python, Django, Django REST Framework
- **Database:** SQLite
- **Authentication:** Token Authentication
- **API Testing:** Postman
- **Environment Configuration:** python-dotenv

## Project Structure

roomsplit/
├── frontend/
├── RoomSplit/
│   ├── config/
│   ├── expenses/
│   ├── .env.example
│   ├── manage.py
│   └── requirements.txt
├── .gitignore
└── README.md

## Prerequisites

- Python
- Node.js
- npm

Use versions compatible with the project dependencies.

## Installation

### Backend

Run the following commands from the main project
folder using Windows CMD:

```cmd
cd RoomSplit
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python -c "import secrets; open('.env', 'x').write('DJANGO_SECRET_KEY=' + secrets.token_urlsafe(50) + '\n')"
python manage.py migrate
python manage.py runserver
```

Generate the secret key only during first-time setup.
If a configured .env file already exists, skip that command.

Backend URL: http://127.0.0.1:8000/

### Frontend

Open a separate terminal in the main project folder:

```cmd
cd frontend
npm install
npm run dev
```

Frontend URL: http://localhost:5173/

Keep both servers running simultaneously.

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/register/ | Register user |
| POST | /api/login/ | User login |
| POST | /api/logout/ | User logout |
| GET, POST | /api/rooms/ | Expense groups |
| GET, POST | /api/members/ | Group members |
| GET, POST | /api/expenses/ | Expenses |
| PUT, DELETE | /api/expenses/{id}/ | Update or delete expense |
| DELETE | /api/rooms/{id}/ | Delete group |
| GET | /api/rooms/{id}/summary/ | Expense summary |
| GET | /api/rooms/{id}/settlements/ | Settlement calculations |
| GET, POST | /api/rooms/{id}/repayments/ | Repayment management |

Protected endpoints require token authentication.

## Security Features

- Django password hashing
- Token-based authentication
- User-specific expense groups
- Input validation
- Environment-based secret key
- Private database and environment files excluded from Git

Never upload the .env file or local database to GitHub.

## Future Improvements

- Custom expense splitting
- Expense analytics and charts
- Downloadable expense reports
- Group invitations
- PostgreSQL integration
- Automated testing
- Online deployment

## Project Status

Version 1.0 — Local MVP completed.

Frontend build and Django configuration checks passed.

RoomSplit records repayments manually and does not
process actual money transfers. Additional security
testing and production configuration are required
before public deployment.