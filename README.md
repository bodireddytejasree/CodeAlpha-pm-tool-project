# TaskFlow — Mini Project Management Tool

A basic Trello/Asana-style tool built for "Task 3" of the Full Stack Development Task List:
group projects, task boards, task cards, comments, and — as the bonus — live real-time
updates over WebSockets.

## Stack
- **Frontend:** Plain HTML, CSS, JavaScript (no framework, no build step)
- **Backend:** Express.js (Node.js)
- **Real-time:** Socket.IO (WebSockets) — the bonus feature
- **Database:** A small JSON file store (`backend/data/db.json`), pure JavaScript,
  no native/compiled dependencies
- **Auth:** JWT tokens + bcrypt-hashed passwords

This uses the same stack as Tasks 1 and 2, on port **3002**, so all three can run at once.

## Project structure
```
pm-tool-project/
├── backend/
│   ├── server.js            # Express + Socket.IO server (also serves the frontend)
│   ├── store.js              # JSON file "database"
│   ├── utils.js               # Data shaping, permission checks, notification builder
│   ├── seed.js                # Sample project with tasks in all 3 columns
│   ├── middleware/auth.js     # JWT verification (HTTP + socket)
│   └── routes/
│       ├── auth.js            # register, login, user search (for adding members)
│       ├── projects.js        # create/list/view projects, add/remove members
│       ├── tasks.js           # task CRUD, status changes, comments
│       └── notifications.js   # list + mark-as-read
└── frontend/
    ├── index.html              # Project dashboard
    ├── board.html               # Kanban board (drag-and-drop columns)
    ├── task.html                # Task detail + comment thread
    ├── notifications.html       # Notification list
    ├── login.html / register.html
    ├── css/style.css
    └── js/                      # api.js (shared + socket setup), dashboard.js, board.js, task.js, notifications.js, auth.js
```

## How to run it

1. **Install Node.js** (v18+): https://nodejs.org

2. **Install dependencies:**
   ```bash
   cd pm-tool-project/backend
   npm install
   ```

3. **Seed sample data** (1 project, 3 members, 4 tasks across all columns, a comment):
   ```bash
   npm run seed
   ```
   Sample login: `ava@example.com` / `password123` (also `marco@example.com`, `priya@example.com`)

4. **Start the server:**
   ```bash
   npm start
   ```

5. **Open the site:** [http://localhost:3002](http://localhost:3002)

**To see the real-time features in action:** open the same project board in two different
browser windows (or one normal + one incognito), logged in as two different sample users.
Drag a card, add a comment, or add a member in one window — it updates instantly in the
other, no refresh needed.

## How it works

- **Group projects:** `POST /api/projects` creates a project and makes the creator its
  owner. Owners can add/remove members by username (`POST`/`DELETE
  /api/projects/:id/members`); only members can see or work on a project's board.
- **Task boards & cards:** each project has three fixed columns — To Do, In Progress,
  Done. Cards can be created, assigned to any project member, and dragged between columns
  (native HTML5 drag-and-drop) or edited from the task detail page.
- **Comments:** each task has its own comment thread (`task.html`), and commenting notifies
  the task's assignee and creator.
- **Real-time updates (bonus):** the server runs Socket.IO alongside Express. Clients join a
  `project:<id>` room while viewing a board or task, and a personal `user:<id>` room for
  notifications. Creating/moving/deleting a task, adding a comment, or changing membership
  broadcasts an event to everyone currently viewing that project, so boards update live
  across all connected browsers.
- **Notifications:** stored per-user and pushed live over the socket; the bell icon in the
  header shows an unread count that updates in real time.
- **Database:** `backend/data/db.json`, created automatically on first run, with
  collections `users`, `projects`, `projectMembers`, `tasks`, `comments`, `notifications`.

## Things you could extend next
- Multiple boards per project, or custom column names
- Due dates and priority labels on task cards
- @mentions in comments
- Activity log per project
- Drag-and-drop reordering within a column (currently only moves between columns)

## Note on dependencies
This environment doesn't have internet access, so `npm install` hasn't been run here —
run it yourself (step 2 above). All dependencies (`express`, `socket.io`, `bcryptjs`,
`jsonwebtoken`, `cors`) are pure JavaScript with no native compilation step. All backend
data logic (permissions, task/project shaping, notification creation) has been tested
directly in this environment and works correctly — only the Express/Socket.IO/JWT/bcrypt
wiring itself needs `npm install` to run, since those packages aren't available offline
here.
