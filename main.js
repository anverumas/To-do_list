const STORAGE_KEY = 'todo_tasks';

let tasks = loadTasks();
let taskList;
let addTaskButton;

window.addEventListener('load', () => {
    sessionStorage.removeItem('access_token');
    sessionStorage.removeItem('user_id');
    sessionStorage.removeItem('username');

    taskList = document.querySelector('#task-list');
    addTaskButton = document.querySelector('#add-task');
    addTaskButton.addEventListener('click', addTask);

    taskList.innerHTML = '';
    tasks.forEach(renderTask);
});

function loadTasks() {
    try {
        const savedTasks = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return Array.isArray(savedTasks) ? savedTasks : [];
    } catch (error) {
        return [];
    }
}

function saveTasks() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function createTask() {
    return {
        id: Date.now(),
        title: 'New task',
        marked_as_done: false
    };
}

function addTask() {
    const task = createTask();
    tasks.push(task);
    saveTasks();
    renderTask(task);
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

    name.addEventListener('change', () => {
        task.title = name.value.trim() || 'New task';
        name.value = task.title;
        saveTasks();
    });

    checkbox.addEventListener('change', () => {
        task.marked_as_done = checkbox.checked;
        saveTasks();
    });

    const deleteButton = taskRow.querySelector('.delete-task');
    deleteButton.addEventListener('click', () => deleteTask(task, taskRow));

    hydrateAntCheckboxes(taskRow);
    return taskRow;
}

function deleteTask(task, taskRow) {
    taskRow.remove();
    tasks = tasks.filter(item => item.id !== task.id);
    saveTasks();
}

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
