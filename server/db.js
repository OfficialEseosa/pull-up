//the one MySQL connection the whole server shares
//it lives in its own file so server.js and every file in routes/ can require it
const mysql = require("mysql2"); //uses new mysql package

//connection settings come from .env so the password is never in the code
const conn = mysql.createConnection(
    {
        host:process.env.DB_HOST,
        user:process.env.DB_USER,
        password:process.env.DB_PASSWORD,
        database:process.env.DB_NAME,
        port:process.env.DB_PORT
    });

module.exports = conn;
