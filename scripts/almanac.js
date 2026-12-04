document.addEventListener("DOMContentLoaded", () => {
  console.log("✨ Question generator active.");

  fetch('data/worldbuilding.json')
    .then(res => res.json())
    .then(data => {
      const btn = document.getElementById("generate-question-btn");
      const output = document.getElementById("generated-question");

      if (btn && output) {
        btn.addEventListener("click", () => {
          const list = data.questionTemplates;
          const template = list[Math.floor(Math.random() * list.length)];
          const { fillVars, worldLookups } = window.Check20Fill;
          output.textContent = fillVars(template, worldLookups(data));
        });
      }
    })
    .catch(err => console.error("❌ Failed to load worldbuilding.json", err));
});