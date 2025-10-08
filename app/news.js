const API_URL = "http://localhost:8787/api/items";

document.addEventListener("DOMContentLoaded", () => {
  const tabs = document.querySelectorAll(".tab");
  const sections = document.querySelectorAll(".tab-content");

  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      tabs.forEach(t => t.classList.remove("active"));
      sections.forEach(s => s.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(tab.dataset.target)?.classList.add("active");
    });
  });

  loadNews();
  setInterval(loadNews, 60_000);
});

async function loadNews() {
  try {
    const res = await fetch(API_URL);
    const data = await res.json();

    const sections = {
      "news-container": document.getElementById("news-container"),
      "weather-container": document.getElementById("weather-container"),
      "travel-container": document.getElementById("travel-container"),
      "emergency-container": document.getElementById("emergency-container"),
      "sports-container": document.getElementById("sports-container"),
    };

    Object.values(sections).forEach(el => (el.innerHTML = ""));

    data.clusters.forEach(cluster => {
      const item = cluster.items[0];
      const src = item.source_name?.toLowerCase() || "";

      let target = "news-container";
      if (src.includes("weather")) target = "weather-container";
      else if (src.includes("travel")) target = "travel-container";
      else if (src.includes("police") || src.includes("fire")) target = "emergency-container";
      else if (src.includes("sport")) target = "sports-container";

      const fullText = item.body && item.body.length > 0 ? item.body : "(No summary available)";
      const shortText = fullText.slice(0, 350) + (fullText.length > 350 ? "..." : "");

      const div = document.createElement("div");
      div.className = "news-card";
      div.innerHTML = `
        <div class="card-header">
          <h3><a href="${item.url}" target="_blank">${item.headline}</a></h3>
        </div>
        <div class="card-meta">
          <span class="source-badge">${item.source_name}</span>
          <span class="time">${new Date(item.published_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
        <p class="news-text">${shortText}</p>
        ${
          fullText.length > 350
            ? `<button class="read-more-btn">Read more</button>`
            : ""
        }
      `;

      const readMoreBtn = div.querySelector(".read-more-btn");
      if (readMoreBtn) {
        readMoreBtn.addEventListener("click", () => {
          const textEl = div.querySelector(".news-text");
          if (readMoreBtn.textContent === "Read more") {
            textEl.textContent = fullText;
            readMoreBtn.textContent = "Show less";
          } else {
            textEl.textContent = shortText;
            readMoreBtn.textContent = "Read more";
          }
        });
      }

      sections[target]?.appendChild(div);
    });
  } catch (err) {
    console.error("Error loading news:", err);
  }
}