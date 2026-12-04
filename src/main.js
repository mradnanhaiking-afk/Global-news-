import { supabase } from "./supabase.js";

// GLOBAL NEWS - MAIN APPLICATION

const newsList = document.getElementById("news-list");
const videoList = document.getElementById("videoList");

// Format publication date
function formatDate(date) {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

// Create news article card
function createNewsCard(article) {
  const card = document.createElement("article");

  if (article.image_url) {
    const image = document.createElement("img");
    image.src = article.image_url;
    image.alt = article.title;
    image.loading = "lazy";
    card.appendChild(image);
  }

  const category = document.createElement("small");
  category.textContent = article.category || "INDIA";
  category.className = "category-label";

  const heading = document.createElement("h3");
  heading.textContent = article.title;

  const description = document.createElement("p");
  description.textContent = article.description || "";

  const date = document.createElement("small");
  date.textContent = formatDate(article.created_at);

  card.append(category, heading, description, date);

  return card;
}

// Load published news
async function loadNews() {
  newsList.textContent = "Loading latest news...";

  const { data, error } = await supabase
    .from("articles")
    .select("*")
    .eq("published", true)
    .order("created_at", { ascending: false })
    .limit(12);

  if (error) {
    console.error("News loading error:", error);
    newsList.textContent = "News is temporarily unavailable.";
    return;
  }

  newsList.replaceChildren();

  if (!data || data.length === 0) {
    newsList.textContent = "No news articles published yet.";
    return;
  }

  data.forEach(article => {
    newsList.appendChild(createNewsCard(article));
  });
}

// Load published videos
async function loadVideos() {
  videoList.textContent = "Loading video news...";

  const { data, error } = await supabase
    .from("videos")
    .select("*")
    .eq("published", true)
    .order("created_at", { ascending: false })
    .limit(6);

  if (error) {
    console.error("Video loading error:", error);
    videoList.textContent = "Video news is temporarily unavailable.";
    return;
  }

  videoList.replaceChildren();

  if (!data || data.length === 0) {
    videoList.textContent = "No videos published yet.";
    return;
  }

  data.forEach(video => {
    const card = document.createElement("article");

    const heading = document.createElement("h3");
    heading.textContent = video.title;

    const description = document.createElement("p");
    description.textContent = video.description || "";

    const player = document.createElement("video");
    player.controls = true;
    player.preload = "metadata";
    player.playsInline = true;

    const { data: urlData } = supabase.storage
      .from("news-videos")
      .getPublicUrl(video.storage_path);

    player.src = urlData.publicUrl;

    card.append(heading, description, player);
    videoList.appendChild(card);
  });
}

// Current date
const dateElement = document.getElementById("current-date");

if (dateElement) {
  dateElement.textContent = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

// Initialize homepage
async function initializeWebsite() {
  await Promise.all([
    loadNews(),
    loadVideos()
  ]);
}

initializeWebsite();
