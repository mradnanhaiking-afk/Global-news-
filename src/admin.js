import { supabase } from "./supabase.js";

/* ===============================
   GLOBAL NEWS - ADMIN CONTROL
================================ */

const $ = (id) => document.getElementById(id);

const loginSection = $("login");
const dashboard = $("dashboard");
const loginBtn = $("loginBtn");
const logoutBtn = $("logoutBtn");

let currentUser = null;

/* ---------- MESSAGES ---------- */

function showMessage(element, message, success = false) {
  if (!element) return;

  element.textContent = message;
  element.style.color = success ? "#22c55e" : "#ef4444";
}

/* ---------- ADMIN CHECK ---------- */

async function verifyAdmin(user) {
  if (!user) return false;

  const { data, error } = await supabase
    .from("admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !data) return false;

  currentUser = user;
  return true;
}

/* ---------- DASHBOARD ---------- */

function showDashboard() {
  loginSection.hidden = true;
  dashboard.hidden = false;
  loadOverview();
  loadMedia();
}

function showLogin() {
  dashboard.hidden = true;
  loginSection.hidden = false;
  currentUser = null;
}

/* ---------- LOGIN ---------- */

loginBtn?.addEventListener("click", async () => {
  const email = $("email")?.value.trim();
  const password = $("password")?.value;
  const message = $("loginMessage");

  if (!email || !password) {
    showMessage(message, "Enter email and password.");
    return;
  }

  loginBtn.disabled = true;
  loginBtn.textContent = "Signing in...";

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    showMessage(message, error.message);
    loginBtn.disabled = false;
    loginBtn.textContent = "Login";
    return;
  }

  const allowed = await verifyAdmin(data.user);

  if (!allowed) {
    await supabase.auth.signOut();
    showMessage(message, "Access denied. Admin account required.");
    loginBtn.disabled = false;
    loginBtn.textContent = "Login";
    return;
  }

  showDashboard();
  loginBtn.disabled = false;
  loginBtn.textContent = "Login";
});

/* ---------- SESSION ---------- */

async function checkSession() {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;

  if (!user) {
    showLogin();
    return;
  }

  const allowed = await verifyAdmin(user);

  if (!allowed) {
    await supabase.auth.signOut();
    showLogin();
    return;
  }

  showDashboard();
}

supabase.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_OUT") {
    showLogin();
  }
});

/* ---------- NAVIGATION ---------- */

document.querySelectorAll(".nav-item[data-section]").forEach(button => {
  button.addEventListener("click", () => {
    const target = button.dataset.section;

    document.querySelectorAll(".dashboard-section").forEach(section => {
      section.hidden = section.id !== target;
    });

    document.querySelectorAll(".nav-item").forEach(item => {
      item.classList.remove("active");
    });

    button.classList.add("active");

    const title = $("pageTitle");
    if (title) {
      title.textContent = button.textContent.trim();
    }
  });
});

/* ---------- LOGOUT ---------- */

logoutBtn?.addEventListener("click", async () => {
  await supabase.auth.signOut();
  showLogin();
});

/* ---------- OVERVIEW ---------- */

async function loadOverview() {
  if (!currentUser) return;

  const [articles, videos] = await Promise.all([
    supabase.from("articles").select("*", {
      count: "exact",
      head: true
    }),
    supabase.from("videos").select("*", {
      count: "exact",
      head: true
    })
  ]);

  const articleCount = $("articleCount");
  const videoCount = $("videoCount");

  if (articleCount) {
    articleCount.textContent = articles.count ?? 0;
  }

  if (videoCount) {
    videoCount.textContent = videos.count ?? 0;
  }
}

/* ---------- PUBLISH ARTICLE ---------- */

$("articleForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentUser || !(await verifyAdmin(currentUser))) {
    showMessage($("articleStatus"), "Admin verification failed.");
    return;
  }

  const title = $("articleTitle").value.trim();
  const category = $("articleCategory").value;
  const description = $("articleDescription").value.trim();
  const imageUrl = $("articleImage").value.trim();
  const published = $("articlePublished").checked;

  if (!title || !description) {
    showMessage($("articleStatus"), "Title and description are required.");
    return;
  }

  const submitButton = $("articleSubmit");
  submitButton.disabled = true;

  const { error } = await supabase.from("articles").insert({
    title,
    category,
    description,
    image_url: imageUrl || null,
    published
  });

  submitButton.disabled = false;

  if (error) {
    showMessage($("articleStatus"), error.message);
    return;
  }

  showMessage($("articleStatus"), "Article saved successfully.", true);
  $("articleForm").reset();
  loadOverview();
});

/* ---------- VIDEO UPLOAD ---------- */

$("videoForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentUser || !(await verifyAdmin(currentUser))) {
    showMessage($("status"), "Admin verification failed.");
    return;
  }

  const title = $("videoTitle").value.trim();
  const description = $("videoDescription").value.trim();
  const file = $("videoFile").files[0];
  const published = $("videoPublished").checked;
  const status = $("status");
  const uploadButton = $("uploadBtn");

  if (!title || !file) {
    showMessage(status, "Video title and file are required.");
    return;
  }

  const allowedTypes = ["video/mp4", "video/webm"];

  if (!allowedTypes.includes(file.type)) {
    showMessage(status, "Only MP4 and WebM videos are allowed.");
    return;
  }

  const maxSize = 100 * 1024 * 1024;

  if (file.size > maxSize) {
    showMessage(status, "Video must be smaller than 100 MB.");
    return;
  }

  uploadButton.disabled = true;
  uploadButton.textContent = "Uploading...";

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `${crypto.randomUUID()}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from("news-videos")
    .upload(storagePath, file, {
      contentType: file.type,
      upsert: false
    });

  if (uploadError) {
    showMessage(status, uploadError.message);
    uploadButton.disabled = false;
    uploadButton.textContent = "Upload Video";
    return;
  }

  const { error: databaseError } = await supabase
    .from("videos")
    .insert({
      title,
      description,
      storage_path: storagePath,
      published
    });

  if (databaseError) {
    await supabase.storage
      .from("news-videos")
      .remove([storagePath]);

    showMessage(status, databaseError.message);
  } else {
    showMessage(status, "Video uploaded successfully.", true);
    $("videoForm").reset();
    loadOverview();
    loadMedia();
  }

  uploadButton.disabled = false;
  uploadButton.textContent = "Upload Video";
});

/* ---------- MEDIA LIBRARY ---------- */

async function loadMedia() {
  if (!currentUser) return;

  const mediaList = $("mediaList");
  if (!mediaList) return;

  const { data, error } = await supabase
    .from("videos")
    .select("id,title,created_at,published")
    .order("created_at", { ascending: false });

  mediaList.replaceChildren();

  if (error) {
    mediaList.textContent = "Could not load media.";
    return;
  }

  if (!data?.length) {
    mediaList.textContent = "No videos uploaded yet.";
    return;
  }

  data.forEach(video => {
    const item = document.createElement("div");
    item.className = "media-item";

    const heading = document.createElement("h4");
    heading.textContent = video.title;

    const status = document.createElement("p");
    status.textContent = video.published ? "Published" : "Draft";

    item.append(heading, status);
    mediaList.appendChild(item);
  });
}

/* ---------- INITIALIZE ---------- */

checkSession();
