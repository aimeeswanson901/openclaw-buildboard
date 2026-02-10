import type { OpenClawPluginApi } from "openclaw/plugin-sdk";
import { loadData, saveData, nowIso, uid, type BuildBoardData, type Project, type Task, type ProjectStatus, type TaskStatus, type Priority } from "./src/store";

export default function register(api: OpenClawPluginApi) {
  const cfg = (api.pluginConfig ?? {}) as { dataFile?: string };
  const dataFile = cfg.dataFile || "~/.openclaw/buildboard/data.json";

  function read(): BuildBoardData {
    return loadData(dataFile);
  }

  function write(data: BuildBoardData) {
    saveData(dataFile, data);
  }

  api.registerHttpRoute({
    path: "/buildboard",
    handler: (_req, res) => {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>BuildBoard</title>
  <style>
    :root {
      --bg:#0b0f10; --panel:#0f1416; --border:#1f2a2e;
      --text:#c9f2c7; --muted:#7aa07a; --cyan:#59f2e6;
      --red:#ff5f56; --yellow:#fcd34d; --green:#7CFC9A; --purple:#b794f4;
    }
    * { box-sizing: border-box; }
    body { margin:0; background:var(--bg); color:var(--text); font-family:"JetBrains Mono","Fira Code",monospace; font-size:14px; line-height:1.5; }
    .dashboard{display:grid;grid-template-rows:44px 1fr 38px;grid-template-columns:240px 1fr;grid-template-areas:"top top" "side main" "bottom bottom";min-height:100vh}
    .topbar{grid-area:top;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:12px;padding:0 12px;background:var(--panel)}
    .sidebar{grid-area:side;border-right:1px solid var(--border);padding:12px;background:var(--panel)}
    .main{grid-area:main;padding:12px;overflow:auto}
    .bottombar{grid-area:bottom;border-top:1px solid var(--border);padding:8px 12px;background:#0a0d0e;display:flex;gap:8px;align-items:center}
    .panel{border:1px solid var(--border);padding:10px;margin-bottom:12px;background:rgba(15,20,22,0.6)}
    .panel h3{margin:0 0 8px;font-size:12px;color:var(--cyan);text-transform:uppercase;letter-spacing:.08em}
    .muted{color:var(--muted)}
    label{font-size:11px;color:var(--muted);display:block;margin-bottom:4px}
    input,select,textarea{width:100%;padding:6px 8px;font-size:13px;color:var(--text);background:#0c1113;border:1px solid var(--border)}
    button{padding:6px 10px;font-size:12px;color:var(--text);background:#12202a;border:1px solid var(--border);cursor:pointer}
    button:hover{border-color:var(--cyan);color:var(--cyan)}
    table{width:100%;border-collapse:collapse;margin-top:8px}
    th,td{text-align:left;padding:6px;border-bottom:1px solid var(--border);font-size:12px}
    .badge{display:inline-block;padding:2px 6px;border:1px solid var(--border);color:var(--cyan)}
    .badge.todo{color:var(--yellow)} .badge.running{color:var(--green)} .badge.finished{color:var(--purple)} .badge.paused{color:var(--red)}
    .badge.low{color:#7CFC9A} .badge.medium{color:var(--yellow)} .badge.high{color:var(--red)} .badge.critical{color:var(--purple)}
    .nav-item{padding:6px 4px;color:var(--muted);cursor:pointer}
    .nav-item.active{color:var(--cyan)}
    .page{display:none} .page.active{display:block}
    .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
    .scanlines::after{content:"";pointer-events:none;position:fixed;inset:0;background:repeating-linear-gradient(to bottom,rgba(255,255,255,.03),rgba(255,255,255,.03) 1px,transparent 1px,transparent 3px);mix-blend-mode:soft-light;opacity:.25}
    @media (max-width: 1000px){.dashboard{grid-template-columns:1fr;grid-template-areas:"top" "main" "bottom";grid-template-rows:44px auto 38px}.sidebar{display:none} .grid{grid-template-columns:1fr}}
  </style>
</head>
<body class="scanlines">
  <div class="dashboard">
    <div class="topbar">
      <strong>BuildBoard</strong>
      <span class="badge">ONLINE</span>
      <span class="muted" id="clock"></span>
    </div>

    <div class="sidebar">
      <div class="panel">
        <h3>Nav</h3>
        <div class="nav-item active" data-page="overview">Overview</div>
        <div class="nav-item" data-page="projects">Projects</div>
        <div class="nav-item" data-page="tasks">Tasks</div>
        <div class="nav-item" data-page="settings">Settings</div>
      </div>
      <div class="panel">
        <h3>Status</h3>
        <div class="muted">Project tracking for dev work</div>
        <div>Storage: JSON</div>
      </div>
    </div>

    <div class="main">
      <div class="page active" id="page-overview">
        <div class="panel">
          <h3>Summary</h3>
          <div class="grid">
            <div class="panel" style="margin:0;">
              <div class="muted">Projects (total)</div>
              <div id="sumProjects">0</div>
            </div>
            <div class="panel" style="margin:0;">
              <div class="muted">Running</div>
              <div id="sumRunning">0</div>
            </div>
            <div class="panel" style="margin:0;">
              <div class="muted">Finished</div>
              <div id="sumFinished">0</div>
            </div>
          </div>
        </div>

        <div class="panel">
          <h3>Projects by status</h3>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Status</th>
                <th>Owner</th>
                <th>Target</th>
              </tr>
            </thead>
            <tbody id="projectRows"></tbody>
          </table>
        </div>

        <div class="panel">
          <h3>Tasks (recent)</h3>
          <table>
            <thead>
              <tr>
                <th>Task</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Project</th>
              </tr>
            </thead>
            <tbody id="taskRows"></tbody>
          </table>
        </div>
      </div>

      <div class="page" id="page-projects">
        <div class="panel">
          <h3>Create project</h3>
          <div class="grid">
            <div>
              <label>Name</label>
              <input id="pName" placeholder="API Security Service" />
            </div>
            <div>
              <label>Status</label>
              <select id="pStatus">
                <option value="todo">todo</option>
                <option value="running">running</option>
                <option value="finished">finished</option>
                <option value="paused">paused</option>
              </select>
            </div>
            <div>
              <label>Owner</label>
              <input id="pOwner" placeholder="robdev" />
            </div>
            <div>
              <label>Target date</label>
              <input id="pTarget" type="date" />
            </div>
            <div>
              <label>Tags (comma)</label>
              <input id="pTags" placeholder="fastapi, nextjs" />
            </div>
            <div>
              <label>Links (comma)</label>
              <input id="pLinks" placeholder="https://repo, https://docs" />
            </div>
          </div>
          <div style="margin-top:8px;">
            <label>Description</label>
            <textarea id="pDesc" rows="3" placeholder="Short summary"></textarea>
          </div>
          <div style="margin-top:8px; display:flex; gap:8px;">
            <button id="createProject">Create</button>
          </div>
        </div>

        <div class="panel">
          <h3>All projects</h3>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Status</th>
                <th>Owner</th>
                <th>Tasks</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="projectsTable"></tbody>
          </table>
        </div>
      </div>

      <div class="page" id="page-tasks">
        <div class="panel">
          <h3>Add task</h3>
          <div class="grid">
            <div>
              <label>Project</label>
              <select id="tProject"></select>
            </div>
            <div>
              <label>Title</label>
              <input id="tTitle" placeholder="Implement rate limiter" />
            </div>
            <div>
              <label>Status</label>
              <select id="tStatus">
                <option value="todo">todo</option>
                <option value="doing">doing</option>
                <option value="blocked">blocked</option>
                <option value="done">done</option>
              </select>
            </div>
            <div>
              <label>Priority</label>
              <select id="tPriority">
                <option value="low">low</option>
                <option value="medium">medium</option>
                <option value="high">high</option>
                <option value="critical">critical</option>
              </select>
            </div>
            <div>
              <label>Owner</label>
              <input id="tOwner" placeholder="robdev" />
            </div>
            <div>
              <label>Due date</label>
              <input id="tDue" type="date" />
            </div>
          </div>
          <div style="margin-top:8px;">
            <label>Notes</label>
            <textarea id="tNotes" rows="3"></textarea>
          </div>
          <div style="margin-top:8px; display:flex; gap:8px;">
            <button id="addTask">Add task</button>
          </div>
        </div>

        <div class="panel">
          <h3>Tasks (all)</h3>
          <table>
            <thead>
              <tr>
                <th>Task</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Project</th>
                <th>Owner</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="tasksTable"></tbody>
          </table>
        </div>
      </div>

      <div class="page" id="page-settings">
        <div class="panel">
          <h3>Storage</h3>
          <div class="muted">Data file is configured in openclaw.json.</div>
          <pre id="configOut" style="white-space:pre-wrap; margin-top:8px;"></pre>
        </div>
      </div>
    </div>

    <div class="bottombar">
      <span class="muted">build@host:~$</span>
      <input class="cmd" value="projects --track" readonly />
    </div>
  </div>

  <script>
    let state = { projects: [] };

    function updateClock() {
      const el = document.getElementById('clock');
      if (!el) return;
      el.textContent = new Date().toLocaleTimeString();
    }

    async function loadData() {
      const res = await fetch('/buildboard/data');
      state = await res.json();
      renderAll();
    }

    async function saveProject(payload) {
      await fetch('/buildboard/projects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      loadData();
    }

    async function updateProject(id, patch) {
      await fetch('/buildboard/projects/' + id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
      loadData();
    }

    async function deleteProject(id) {
      await fetch('/buildboard/projects/' + id, { method: 'DELETE' });
      loadData();
    }

    async function addTask(projectId, payload) {
      await fetch('/buildboard/projects/' + projectId + '/tasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      loadData();
    }

    async function updateTask(projectId, taskId, patch) {
      await fetch('/buildboard/projects/' + projectId + '/tasks/' + taskId, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
      loadData();
    }

    async function deleteTask(projectId, taskId) {
      await fetch('/buildboard/projects/' + projectId + '/tasks/' + taskId, { method: 'DELETE' });
      loadData();
    }

    function renderAll() {
      renderOverview();
      renderProjects();
      renderTasks();
      renderProjectOptions();
      renderConfig();
    }

    function renderOverview() {
      const total = state.projects.length;
      const running = state.projects.filter(p => p.status === 'running').length;
      const finished = state.projects.filter(p => p.status === 'finished').length;
      document.getElementById('sumProjects').textContent = String(total);
      document.getElementById('sumRunning').textContent = String(running);
      document.getElementById('sumFinished').textContent = String(finished);

      const projectRows = document.getElementById('projectRows');
      projectRows.innerHTML = state.projects.map(p => {
        return '<tr>' +
          '<td>' + p.name + '</td>' +
          '<td><span class="badge ' + p.status + '">' + p.status + '</span></td>' +
          '<td>' + (p.owner || '') + '</td>' +
          '<td>' + (p.targetDate || '') + '</td>' +
        '</tr>';
      }).join('');

      const tasks = state.projects.flatMap(p => p.tasks.map(t => ({ ...t, projectName: p.name, projectId: p.id })));
      const recent = tasks.slice(0, 10);
      const taskRows = document.getElementById('taskRows');
      taskRows.innerHTML = recent.map(t => {
        return '<tr>' +
          '<td>' + t.title + '</td>' +
          '<td><span class="badge ' + t.status + '">' + t.status + '</span></td>' +
          '<td><span class="badge ' + t.priority + '">' + t.priority + '</span></td>' +
          '<td>' + t.projectName + '</td>' +
        '</tr>';
      }).join('');
    }

    function renderProjects() {
      const table = document.getElementById('projectsTable');
      table.innerHTML = state.projects.map(p => {
        return '<tr>' +
          '<td>' + p.name + '</td>' +
          '<td><span class="badge ' + p.status + '">' + p.status + '</span></td>' +
          '<td>' + (p.owner || '') + '</td>' +
          '<td>' + (p.tasks?.length || 0) + '</td>' +
          '<td>' +
            '<button data-action="finish" data-id="' + p.id + '">Finish</button> ' +
            '<button data-action="delete" data-id="' + p.id + '">Delete</button>' +
          '</td>' +
        '</tr>';
      }).join('');

      table.querySelectorAll('button').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-id');
          const action = btn.getAttribute('data-action');
          if (action === 'finish') updateProject(id, { status: 'finished' });
          if (action === 'delete') deleteProject(id);
        });
      });
    }

    function renderTasks() {
      const table = document.getElementById('tasksTable');
      const tasks = state.projects.flatMap(p => p.tasks.map(t => ({ ...t, projectName: p.name, projectId: p.id })));
      table.innerHTML = tasks.map(t => {
        return '<tr>' +
          '<td>' + t.title + '</td>' +
          '<td><span class="badge ' + t.status + '">' + t.status + '</span></td>' +
          '<td><span class="badge ' + t.priority + '">' + t.priority + '</span></td>' +
          '<td>' + t.projectName + '</td>' +
          '<td>' + (t.owner || '') + '</td>' +
          '<td>' +
            '<button data-action="done" data-id="' + t.id + '" data-project="' + t.projectId + '">Done</button> ' +
            '<button data-action="delete" data-id="' + t.id + '" data-project="' + t.projectId + '">Delete</button>' +
          '</td>' +
        '</tr>';
      }).join('');

      table.querySelectorAll('button').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-id');
          const pid = btn.getAttribute('data-project');
          const action = btn.getAttribute('data-action');
          if (action === 'done') updateTask(pid, id, { status: 'done' });
          if (action === 'delete') deleteTask(pid, id);
        });
      });
    }

    function renderProjectOptions() {
      const select = document.getElementById('tProject');
      select.innerHTML = state.projects.map(p => '<option value="' + p.id + '">' + p.name + '</option>').join('');
    }

    function renderConfig() {
      const out = {
        plugins: {
          entries: {
            buildboard: { enabled: true, config: { dataFile: "~/.openclaw/buildboard/data.json" } }
          }
        }
      };
      document.getElementById('configOut').textContent = JSON.stringify(out, null, 2);
    }

    document.getElementById('createProject').addEventListener('click', () => {
      const payload = {
        name: document.getElementById('pName').value.trim(),
        status: document.getElementById('pStatus').value,
        owner: document.getElementById('pOwner').value.trim(),
        targetDate: document.getElementById('pTarget').value || undefined,
        tags: document.getElementById('pTags').value.split(',').map(s => s.trim()).filter(Boolean),
        links: document.getElementById('pLinks').value.split(',').map(s => s.trim()).filter(Boolean),
        description: document.getElementById('pDesc').value.trim()
      };
      if (!payload.name) return;
      saveProject(payload);
    });

    document.getElementById('addTask').addEventListener('click', () => {
      const projectId = document.getElementById('tProject').value;
      if (!projectId) return;
      const payload = {
        title: document.getElementById('tTitle').value.trim(),
        status: document.getElementById('tStatus').value,
        priority: document.getElementById('tPriority').value,
        owner: document.getElementById('tOwner').value.trim(),
        dueDate: document.getElementById('tDue').value || undefined,
        notes: document.getElementById('tNotes').value.trim()
      };
      if (!payload.title) return;
      addTask(projectId, payload);
    });

    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', () => {
        const page = item.getAttribute('data-page');
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
        item.classList.add('active');
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        const target = document.getElementById('page-' + page);
        if (target) target.classList.add('active');
      });
    });

    updateClock();
    setInterval(updateClock, 1000);
    loadData();
  </script>
</body>
</html>`);
    },
  });

  api.registerHttpRoute({
    path: "/buildboard/data",
    handler: (_req, res) => {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify(read()));
    },
  });

  api.registerHttpRoute({
    path: "/buildboard/projects",
    handler: (req, res) => {
      if (req.method !== "POST") {
        res.statusCode = 405; res.end(JSON.stringify({ error: "Method not allowed" })); return;
      }
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        try {
          const payload = JSON.parse(body || "{}");
          const data = read();
          const now = nowIso();
          const project: Project = {
            id: uid(),
            name: String(payload.name || "").trim(),
            status: (payload.status as ProjectStatus) || "todo",
            description: payload.description || undefined,
            owner: payload.owner || undefined,
            tags: Array.isArray(payload.tags) ? payload.tags : [],
            startDate: payload.startDate || undefined,
            targetDate: payload.targetDate || undefined,
            links: Array.isArray(payload.links) ? payload.links : [],
            notes: payload.notes || undefined,
            tasks: [],
            createdAt: now,
            updatedAt: now,
          };
          if (!project.name) throw new Error("name required");
          data.projects.push(project);
          write(data);
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(JSON.stringify(project));
        } catch (err) {
          res.statusCode = 400; res.end(JSON.stringify({ error: String(err) }));
        }
      });
    },
  });

  api.registerHttpRoute({
    path: "/buildboard/projects/:",
    handler: (req, res) => {
      const url = new URL(req.url ?? "/buildboard/projects", "http://localhost");
      const id = url.pathname.split("/").pop() || "";
      const data = read();
      const project = data.projects.find(p => p.id === id);
      if (!project) { res.statusCode = 404; res.end(JSON.stringify({ error: "not found" })); return; }

      if (req.method === "PATCH") {
        let body = "";
        req.on("data", (c) => (body += c));
        req.on("end", () => {
          try {
            const patch = JSON.parse(body || "{}");
            if (patch.name !== undefined) project.name = String(patch.name || project.name);
            if (patch.status) project.status = patch.status;
            if (patch.description !== undefined) project.description = patch.description || undefined;
            if (patch.owner !== undefined) project.owner = patch.owner || undefined;
            if (patch.tags) project.tags = Array.isArray(patch.tags) ? patch.tags : project.tags;
            if (patch.links) project.links = Array.isArray(patch.links) ? patch.links : project.links;
            if (patch.startDate !== undefined) project.startDate = patch.startDate || undefined;
            if (patch.targetDate !== undefined) project.targetDate = patch.targetDate || undefined;
            if (patch.notes !== undefined) project.notes = patch.notes || undefined;
            project.updatedAt = nowIso();
            write(data);
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            res.end(JSON.stringify(project));
          } catch (err) {
            res.statusCode = 400; res.end(JSON.stringify({ error: String(err) }));
          }
        });
        return;
      }

      if (req.method === "DELETE") {
        data.projects = data.projects.filter(p => p.id !== id);
        write(data);
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      res.statusCode = 405; res.end(JSON.stringify({ error: "Method not allowed" }));
    },
  });

  api.registerHttpRoute({
    path: "/buildboard/projects/:/tasks",
    handler: (req, res) => {
      if (req.method !== "POST") { res.statusCode = 405; res.end(JSON.stringify({ error: "Method not allowed" })); return; }
      const url = new URL(req.url ?? "/buildboard/projects", "http://localhost");
      const parts = url.pathname.split("/");
      const projectId = parts[parts.length - 2];
      const data = read();
      const project = data.projects.find(p => p.id === projectId);
      if (!project) { res.statusCode = 404; res.end(JSON.stringify({ error: "project not found" })); return; }
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        try {
          const payload = JSON.parse(body || "{}");
          const now = nowIso();
          const task: Task = {
            id: uid(),
            title: String(payload.title || "").trim(),
            status: (payload.status as TaskStatus) || "todo",
            priority: (payload.priority as Priority) || "medium",
            dueDate: payload.dueDate || undefined,
            owner: payload.owner || undefined,
            links: Array.isArray(payload.links) ? payload.links : [],
            notes: payload.notes || undefined,
            createdAt: now,
            updatedAt: now,
          };
          if (!task.title) throw new Error("title required");
          project.tasks.push(task);
          project.updatedAt = now;
          write(data);
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(JSON.stringify(task));
        } catch (err) {
          res.statusCode = 400; res.end(JSON.stringify({ error: String(err) }));
        }
      });
    },
  });

  api.registerHttpRoute({
    path: "/buildboard/projects/:/tasks/:",
    handler: (req, res) => {
      const url = new URL(req.url ?? "/buildboard/projects", "http://localhost");
      const parts = url.pathname.split("/");
      const taskId = parts[parts.length - 1];
      const projectId = parts[parts.length - 3];
      const data = read();
      const project = data.projects.find(p => p.id === projectId);
      if (!project) { res.statusCode = 404; res.end(JSON.stringify({ error: "project not found" })); return; }
      const task = project.tasks.find(t => t.id === taskId);
      if (!task) { res.statusCode = 404; res.end(JSON.stringify({ error: "task not found" })); return; }

      if (req.method === "PATCH") {
        let body = "";
        req.on("data", (c) => (body += c));
        req.on("end", () => {
          try {
            const patch = JSON.parse(body || "{}");
            if (patch.title !== undefined) task.title = String(patch.title || task.title);
            if (patch.status) task.status = patch.status;
            if (patch.priority) task.priority = patch.priority;
            if (patch.dueDate !== undefined) task.dueDate = patch.dueDate || undefined;
            if (patch.owner !== undefined) task.owner = patch.owner || undefined;
            if (patch.links) task.links = Array.isArray(patch.links) ? patch.links : task.links;
            if (patch.notes !== undefined) task.notes = patch.notes || undefined;
            task.updatedAt = nowIso();
            project.updatedAt = task.updatedAt;
            write(data);
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            res.end(JSON.stringify(task));
          } catch (err) {
            res.statusCode = 400; res.end(JSON.stringify({ error: String(err) }));
          }
        });
        return;
      }

      if (req.method === "DELETE") {
        project.tasks = project.tasks.filter(t => t.id !== taskId);
        project.updatedAt = nowIso();
        write(data);
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      res.statusCode = 405; res.end(JSON.stringify({ error: "Method not allowed" }));
    },
  });
}
