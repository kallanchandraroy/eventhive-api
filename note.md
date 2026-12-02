Question 1: JWT Authentication Flow

Hello, in this video I will explain how JWT authentication works and how I securely verify JWT tokens using Express middleware.

JWT stands for JSON Web Token. It is commonly used for stateless authentication in web applications and REST APIs.

The authentication process starts when a user submits their email and password to the login endpoint. The server validates the credentials by comparing the submitted password with the hashed password stored in the database.

If the credentials are valid, the server generates a JWT using a secret key. The token usually contains information such as the user's ID, role, and expiration time.

The server sends this token back to the client. The client can then include it in the Authorization header of subsequent API requests using the Bearer token format.

For example, the header would look like: Bearer followed by the JWT.

In Express, I implement authentication using middleware. The middleware extracts the token from the Authorization header, verifies it using the JWT secret, and checks whether the token is valid and has not expired.

If verification is successful, I attach the decoded user information to the request object, such as req.user, and call next() to allow the request to continue to the controller.

If the token is missing, invalid, or expired, the middleware returns a 401 Unauthorized response.

For security, I never store passwords or sensitive information inside the JWT payload. I use a strong secret stored in environment variables, set an expiration time, and verify the token's signature before trusting its contents.

I also make sure that the application uses HTTPS to protect tokens during transmission.

The main advantage of JWT is that the server does not need to maintain a session for every authenticated user. This makes authentication useful for scalable APIs and distributed applications.

Thank you.

Q3 — SQL Injection & Parameterized Queries

Hello, today I will explain SQL injection and how parameterized queries help protect my EventHive application.

EventHive uses PostgreSQL with the native `pg` driver, and I use raw SQL queries instead of an ORM.

SQL injection is a security vulnerability that occurs when user input is directly concatenated into an SQL query. An attacker can manipulate the query structure by providing malicious input.

For example, if I create a login query by directly concatenating the email and password received from the user, the input may change the intended SQL query and bypass authentication or expose unauthorized data.

To prevent this, I use parameterized queries.

Instead of inserting user input directly into the SQL string, I use placeholders such as `$1` and `$2`, and pass the actual values separately through the query parameters array.

For example, when searching events in EventHive, I use a parameterized query with the `ILIKE` operator. The search keyword is passed separately as a parameter.

The PostgreSQL driver treats the parameter values as data, not as executable SQL instructions. This prevents user input from changing the structure of the query.

I apply this approach to database operations such as user authentication, event searching, event creation, booking management, and updating records.

Parameterized queries are also important for protecting sensitive application data and maintaining secure database operations.

So, in summary, I never concatenate untrusted user input directly into SQL queries. I use parameterized queries with the PostgreSQL `pg` driver to prevent SQL injection and improve the security of my application.

Thank you.


Q5 — Centralized Error Handling

Hello, today I will explain how I implement centralized error handling in my EventHive backend using Express.

In a layered architecture, application logic is separated into routes, controllers, services, and repositories. Errors can occur at any of these layers, for example, during input validation, business logic execution, or database operations.

Instead of handling errors separately in every route and returning inconsistent responses, I use centralized error-handling middleware.

In Express, error-handling middleware uses four parameters: error, request, response, and next. This four-parameter signature allows Express to recognize it as an error handler.

When a synchronous error occurs, Express forwards it to the error-handling middleware. In Express 5, rejected promises from asynchronous route handlers and middleware are also automatically forwarded to the error handler.

For example, if a booking service throws an error because there are insufficient available seats, the error can propagate through the controller to the centralized error handler.

I also use a custom AppError class to represent application errors with appropriate HTTP status codes, such as 400 for invalid requests, 401 for unauthorized access, 403 for forbidden actions, and 404 for resources that are not found.

The centralized middleware formats the response consistently using the standard response structure of my application.

In production, I avoid exposing sensitive internal details such as database errors, stack traces, or environment information to the client. Instead, I log the detailed error for debugging and return a safe message to the user.

This approach makes my application easier to maintain, improves debugging, and ensures consistent error responses across the entire backend.

Thank you.


Video Answer 2 — Q4: Database Connection Pooling (pg.Pool)

Hello, today I will explain database connection pooling in my EventHive application using PostgreSQL and the pg library.

In my project, I use PostgreSQL as my database and the native pg driver. I don't use any ORM.

Database connection pooling is a technique where we maintain a group of reusable database connections instead of creating a new connection for every API request.

Creating a new database connection for every request requires additional resources and time. If an application receives many requests simultaneously, it can create unnecessary overhead and too many database connections.

To solve this problem, I use pg.Pool.

I initialize the connection pool once in my database configuration file using the DATABASE_URL environment variable, and then I reuse this pool throughout my application.

When a request needs to access the database, the pool provides an available connection. After the query completes, the connection can be reused by another request.

For simple database operations, I use pool.query directly. For example, when retrieving all events or searching events, I execute parameterized SQL queries through the pool.

For more complex operations, such as ticket booking, I use a dedicated client from pool.connect and execute the queries inside a database transaction.

For example, when a user books tickets, I need to validate seat availability, decrease the available seats, calculate the total price, and insert the booking record.

These operations must be handled together to maintain database consistency.

If all operations succeed, I commit the transaction. If an error occurs, I roll back the transaction. Finally, I release the client back to the connection pool using client.release.

Connection pooling improves performance, reduces connection overhead, and helps manage database resources efficiently.

This is why I use pg.Pool in my EventHive backend application.

Thank you.


Video Answer 1 — Q2: Role-Based Authorization (RBAC)


Hello, today I will explain how I implement Role-Based Access Control, or RBAC, in my EventHive event and ticket booking application.

In my application, I have two user roles: attendee and organizer.

An attendee can register, log in, browse events, book tickets, view their booking history, and cancel their own bookings.

An organizer can also browse events, but they can create, update, and delete their own events. However, an organizer cannot book tickets for their own events.

To implement this, I use JWT authentication and authorization middleware in Express.

First, when a user successfully logs in, I generate a JWT containing the user's ID and role. For example, the token payload contains an ID and a role, such as organizer.

For every protected request, my authentication middleware extracts the token from the Authorization header and verifies it using my JWT secret.

If the token is valid, I attach the decoded user information to req.user. If the token is missing, invalid, or expired, I return a 401 Unauthorized response.

After authentication, I use authorization middleware to check the user's role.

For example, my event creation endpoint is POST /api/v1/events. I protect this endpoint using authentication middleware followed by authorization middleware that allows only organizers.

If an attendee tries to create an event, the application returns 403 Forbidden.

I also check event ownership when updating or deleting events. I first check whether the event exists, and then verify that the authenticated user's ID matches the event's organizer ID. If another organizer tries to modify someone else's event, I reject the request with a 403 response.

This approach separates authentication from authorization, makes my middleware reusable, and helps keep my application secure and maintainable.

Thank you.

