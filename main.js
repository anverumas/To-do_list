const API_URL = 'https://demo2.z-bit.ee';

let tasks = [];
let taskList;
let addTaskButton;
let authSection;
let todoSection;
let userInfo;
let errorMessage;

window.addEventListener('load', () => {
    taskList = document.querySelector('#task-list');
    addTaskButton = document.querySelector('#add-task');
    authSection = document.querySelector('#auth-section');
    todoSection = document.querySelector('#todo-section');
    userInfo = document.querySelector('#user-info');
    errorMessage = document.querySelector('#error-message');

    document.querySelector('#login-form').addEventListener('submit', login);
    document.querySelector('#register-form').addEventListener('submit', register);
    document.querySelector('#logout').addEventListener('click', logout);
    addTaskButton.addEventListener('click', addTask);

    showLoggedInState();
});

function getToken() {
    return sessionStorage.getItem('access_token');
}

function getUserId() {
    return sessionStorage.getItem('user_id');
}

function getUsername() {
    return sessionStorage.getItem('username');
}

function saveSession(user) {
    sessionStorage.setItem('access_token', user.access_token);
    sessionStorage.setItem('user_id', user.id);
    sessionStorage.setItem('username', user.username);
}

function clearSession() {
    sessionStorage.removeItem('access_token');
    sessionStorage.removeItem('user_id');
    sessionStorage.removeItem('username');
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.hidden = false;
}

function clearError() {
    errorMessage.textContent = '';
    errorMessage.hidden = true;
}

function showLoggedInState() {
    clearError();

    if (getToken()) {
        authSection.hidden = true;
        todoSection.hidden = false;
        userInfo.textContent = `Logged in as ${getUsername()}`;
        loadTasks();
    } else {
        authSection.hidden = false;
        todoSection.hidden = true;
        userInfo.textContent = '';
        taskList.innerHTML = '';
    }
}

async function apiRequest(path, options = {}) {
    const headers = {
        'Content-Type': 'application/json',
        ...(options.headers || {})
    };

    const token = getToken();
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers
    });

    const responseText = await response.text();
    let data = null;

    if (responseText) {
        try {
            data = JSON.parse(responseText);
        } catch {
            data = null;
        }
    }

    if (!response.ok) {
        const validationErrors = [];
        if (Array.isArray(data?.errors)) {
            validationErrors.push(...data.errors.map(item => {
                if (typeof item === 'string') {
                    return item;
                }
                if (item && typeof item === 'object') {
                    const field = item.field || item.attribute;
                    const message = item.message || item.error;
                    return field && message ? `${field}: ${message}` : message;
                }
                return '';
            }).filter(Boolean));
        } else if (data?.errors && typeof data.errors === 'object') {
            for (const [field, messages] of Object.entries(data.errors)) {
                const fieldMessages = Array.isArray(messages) ? messages : [messages];
                fieldMessages.forEach(message => {
                    if (typeof message === 'string') {
                        validationErrors.push(`${field}: ${message}`);
                    }
                });
            }
        }

        const message = validationErrors.length
            ? validationErrors.join(' ')
            : data?.message || responseText || `Request failed (${response.status})`;
        throw new Error(`${message} (HTTP ${response.status})`);
    }

    return data;
}

async function login(event) {
    event.preventDefault();
    clearError();

    const form = event.currentTarget;
    const username = form.username.value.trim();
    const password = form.password.value;

    try {
        const user = await apiRequest('/users/get-token', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });

        saveSession(user);
        form.reset();
        showLoggedInState();
    } catch (error) {
        showError(`Login failed: ${error.message}`);
    }
}

async function register(event) {
    event.preventDefault();
    clearError();

    const form = event.currentTarget;
    const username = form.username.value.trim();
    const password = form.password.value;
    const firstname = form.firstname.value.trim();
    const lastname = form.lastname.value.trim();

    if (!username || !password) {
        showError('Username and password are required.');
        return;
    }

    try {
        const userData = {
            username,
            newPassword: password
        };
        if (firstname) {
            userData.firstname = firstname;
        }
        if (lastname) {
            userData.lastname = lastname;
        }

        const user = await apiRequest('/users', {
            method: 'POST',
            body: JSON.stringify(userData)
        });

        // The registration response already contains an access_token.
        saveSession(user);
        form.reset();
        showLoggedInState();
    } catch (error) {
        showError(`Registration failed: ${error.message}`);
    }
}

function logout() {
    clearSession();
    tasks = [];
    showLoggedInState();
}

async function loadTasks() {
    clearError();

    try {
        tasks = await apiRequest('/tasks');
        taskList.innerHTML = '';
        tasks.forEach(renderTask);
    } catch (error) {
        if (error.message.includes('Unauthorized') || error.message.includes('invalid credentials')) {
            clearSession();
            showLoggedInState();
        } else {
            showError(`Could not load tasks: ${error.message}`);
        }
    }
}

async function addTask() {
    clearError();
    addTaskButton.disabled = true;

    try {
        const task = await apiRequest('/tasks', {
            method: 'POST',
            body: JSON.stringify({
                title: 'New task',
                desc: ''
            })
        });

        tasks.push(task);
        renderTask(task);
    } catch (error) {
        showError(`Could not add task: ${error.message}`);
    } finally {
        addTaskButton.disabled = false;
    }
}

function renderTask(task) {
    const taskRow = createTaskRow(task);
    taskList.appendChild(taskRow);
}

function createTaskRow(task) {
    const taskRow = document
        .querySelector('[data-template="task-row"]')
        .cloneNode(true);

    taskRow.removeAttribute('data-template');
    taskRow.dataset.taskId = task.id;

    const name = taskRow.querySelector("[name='name']");
    name.value = task.title;

    const checkbox = taskRow.querySelector("[name='completed']");
    checkbox.checked = task.marked_as_done;

    name.addEventListener('change', () => updateTask(task, {
        title: name.value.trim() || 'New task'
    }));

    checkbox.addEventListener('change', () => updateTask(task, {
        marked_as_done: checkbox.checked
    }));

    const deleteButton = taskRow.querySelector('.delete-task');
    deleteButton.addEventListener('click', () => deleteTask(task, taskRow));

    hydrateAntCheckboxes(taskRow);
    return taskRow;
}

async function updateTask(task, changes) {
    clearError();

    try {
        await apiRequest(`/tasks/${task.id}`, {
            method: 'PUT',
            body: JSON.stringify(changes)
        });

        // Update our local copy only after the server accepted the change.
        Object.assign(task, changes);
    } catch (error) {
        showError(`Could not update task: ${error.message}`);
        await loadTasks();
    }
}

async function deleteTask(task, taskRow) {
    clearError();

    try {
        await apiRequest(`/tasks/${task.id}`, {
            method: 'DELETE'
        });

        taskRow.remove();
        tasks = tasks.filter(item => item.id !== task.id);
    } catch (error) {
        showError(`Could not delete task: ${error.message}`);
    }
}

function createAntCheckbox() {
    const checkbox = document
        .querySelector('[data-template="ant-checkbox"]')
        .cloneNode(true);
    checkbox.removeAttribute('data-template');
    hydrateAntCheckboxes(checkbox);
    return checkbox;
}

/**
 * Adds the event listeners required by the custom Ant Design checkbox.
 */
function hydrateAntCheckboxes(element) {
    const elements = element.querySelectorAll('.ant-checkbox-wrapper');

    for (let i = 0; i < elements.length; i++) {
        const wrapper = elements[i];

        if (wrapper.__hydrated) {
            continue;
        }
        wrapper.__hydrated = true;

        const checkbox = wrapper.querySelector('.ant-checkbox');
        const input = wrapper.querySelector('.ant-checkbox-input');

        if (input.checked) {
            checkbox.classList.add('ant-checkbox-checked');
        }

        input.addEventListener('change', () => {
            checkbox.classList.toggle('ant-checkbox-checked');
        });
    }
}