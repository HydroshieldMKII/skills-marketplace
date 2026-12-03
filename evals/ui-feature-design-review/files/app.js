const tasks = [];
const list = document.querySelector("#tasks");
const form = document.querySelector("#new-task");

function render() {
  list.replaceChildren(
    ...tasks.map((task) => {
      const item = document.createElement("li");
      const label = document.createElement("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = task.done;
      box.addEventListener("change", () => {
        task.done = box.checked;
        render();
      });
      label.append(box, task.title);
      item.append(label);
      return item;
    }),
  );
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  tasks.push({ title: form.title.value, done: false });
  form.reset();
  render();
});

render();
