// SUPABASE CONNECTION

const SUPABASE_URL =
"https://woakmuykquovppuvlgic.supabase.co";

const SUPABASE_KEY =
"sb_publishable_eVMDw3739klTG6Sx4IZiIA_bjoS5UwT";

const OWNER_UID =
"3a34b519-035a-4c8a-9f81-dbda238cbbd3";

const BUCKET = "portfolio-videos";

const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);
window.mySupabaseClient = db;

// ELEMENTS

const loginModal = document.getElementById("loginModal");

const dashboard = document.getElementById("dashboard");

const videoGrid = document.getElementById("videoGrid");

const adminVideoGrid =
document.getElementById("adminVideoGrid");

let settings = null;

let videos = [];


// LOAD SETTINGS

async function loadSettings() {

    const { data, error } = await db
        .from("site_settings")
        .select("*")
        .limit(1)
        .maybeSingle();

    if (error) {
        console.error(error);
        return;
    }

    settings = data;

    if (!settings) return;

    document.getElementById("ownerName").textContent =
        settings.owner_name || "Abishek";

    document.getElementById("ownerRole").textContent =
        settings.role || "Video Editor";

    document.getElementById("contactName").textContent =
        settings.contact_name || "";

    document.getElementById("contactEmail").textContent =
        settings.email || "";

    document.getElementById("contactPhone").textContent =
        settings.phone || "";

    const drive = document.getElementById("driveButton");

    if (settings.drive_url) {

        drive.href = settings.drive_url;
        drive.style.display = "inline-block";

    } else {

        drive.style.display = "none";

    }

    const instagram =
        document.getElementById("instagramButton");

    if (settings.instagram_url) {

        instagram.href = settings.instagram_url;

    } else {

        instagram.style.display = "none";

    }

}


// LOAD VIDEOS

async function loadVideos() {

    const { data, error } = await db
        .from("videos")
        .select("*")
        .order("id", { ascending: true })
        .limit(4);

    if (error) {

        console.error(error);

        videoGrid.textContent = "Unable to load videos.";

        return;

    }

    videos = data || [];

    renderVideos();

}


// RENDER VISITOR VIDEOS

function renderVideos() {

    videoGrid.innerHTML = "";

    for (let i = 0; i < 4; i++) {

        const video = videos[i];

        const card = document.createElement("div");

        card.className = "video-card";

        if (video && video.video_url) {

            const player = document.createElement("video");

            player.src = video.video_url;

            player.controls = true;

            player.playsInline = true;

            const title = document.createElement("h3");

            title.textContent = video.title || `Video ${i + 1}`;

            const description = document.createElement("p");

            description.textContent = video.description || "";

            card.append(player, title, description);

        } else {

            const title = document.createElement("h3");

            title.textContent = `Video ${i + 1}`;

            const description = document.createElement("p");

            description.textContent = "Coming Soon";

            card.append(title, description);

        }

        videoGrid.appendChild(card);

    }

}


// LOGIN MODAL

document.getElementById("loginOpen").onclick = () => {

    loginModal.style.display = "flex";

};

document.getElementById("loginClose").onclick = () => {

    loginModal.style.display = "none";

};


// OWNER LOGIN

document.getElementById("loginButton").onclick =
async function () {

    const email =
        document.getElementById("ownerEmail").value;

    const password =
        document.getElementById("ownerPassword").value;

    const message =
        document.getElementById("loginMessage");

    message.textContent = "Checking login...";

    const { data, error } = await db.auth.signInWithPassword({

        email,
        password

    });

    if (error) {

        message.textContent = error.message;

        return;

    }

    if (data.user.id !== OWNER_UID) {

        await db.auth.signOut();

        message.textContent = "Owner access only.";

        return;

    }

    loginModal.style.display = "none";

    dashboard.style.display = "block";
    await loadSettings();
    await ensureFourSlots();

    await loadVideos();

    renderAdminVideos();

    fillSettingsForm();

};


// CREATE MISSING SLOTS

async function ensureFourSlots() {

    const { data, error } = await db
        .from("videos")
        .select("id")
        .order("id", { ascending: true });

    if (error) {

        console.error(error);

        return;

    }

    const count = data.length;

    if (count >= 4) return;

    const newRows = [];

    for (let i = count; i < 4; i++) {

        newRows.push({

            title: `Video ${i + 1}`,

            description: "",

            video_url: ""

        });

    }

    const { error: insertError } = await db
        .from("videos")
        .insert(newRows);

    if (insertError) {

        console.error(insertError);

        alert("Unable to create video slots: " + insertError.message);

    }

}


// ADMIN VIDEO DASHBOARD

function renderAdminVideos() {

    adminVideoGrid.innerHTML = "";

    for (let i = 0; i < 4; i++) {

        const video = videos[i];

        const card = document.createElement("div");

        card.className = "admin-card";

        const heading = document.createElement("h3");

        heading.textContent = `Video Slot ${i + 1}`;

        const titleInput = document.createElement("input");

        titleInput.placeholder = "Video Title";

        titleInput.value = video ? video.title || "" : "";

        const descriptionInput = document.createElement("input");

        descriptionInput.placeholder = "Video Description";

        descriptionInput.value =
            video ? video.description || "" : "";

        const fileInput = document.createElement("input");

        fileInput.type = "file";

        fileInput.accept = "video/*";

        const uploadButton = document.createElement("button");

        uploadButton.textContent = "UPLOAD / REPLACE";

        uploadButton.onclick = async () => {

            await uploadVideo(
                video,
                fileInput.files[0],
                titleInput.value,
                descriptionInput.value
            );

        };

        const deleteButton = document.createElement("button");

        deleteButton.textContent = "DELETE VIDEO";

        deleteButton.onclick = async () => {

            if (!video) return;

            if (!confirm("Delete this video?")) return;

            await deleteVideo(video);

        };

        card.append(
            heading,
            titleInput,
            descriptionInput,
            fileInput,
            uploadButton,
            deleteButton
        );

        adminVideoGrid.appendChild(card);

    }

}


// UPLOAD VIDEO

async function uploadVideo(video, file, title, description) {

    if (!file) {

        alert("Please select a video.");

        return;

    }

    const { data: authData } = await db.auth.getUser();

    if (!authData.user || authData.user.id !== OWNER_UID) {

        alert("Owner login required.");

        return;

    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

    const filePath =
        `${OWNER_UID}/${Date.now()}_${safeName}`;

    const { error: uploadError } = await db.storage
        .from(BUCKET)
        .upload(filePath, file);

    if (uploadError) {

        alert(uploadError.message);

        return;

    }

    const { data: urlData } = db.storage
        .from(BUCKET)
        .getPublicUrl(filePath);

    const publicUrl = urlData.publicUrl;

    const values = {

        title: title || "Untitled Video",

        description: description || "",

        video_url: publicUrl

    };

    const { error: updateError } = await db
        .from("videos")
        .update(values)
        .eq("id", video.id);

    if (updateError) {

        alert(updateError.message);

        return;

    }

    alert("Video uploaded successfully!");

    await loadVideos();

    renderAdminVideos();

}


// DELETE VIDEO

async function deleteVideo(video) {

    const { data: authData } = await db.auth.getUser();

    if (!authData.user || authData.user.id !== OWNER_UID) {

        alert("Owner login required.");

        return;

    }

    const prefix =
        `/storage/v1/object/public/${BUCKET}/`;

    const url = video.video_url || "";

    const index = url.indexOf(prefix);

    if (index !== -1) {

        const path = decodeURIComponent(
            url.substring(index + prefix.length)
        );

        await db.storage
            .from(BUCKET)
            .remove([path]);

    }

    const { error } = await db
        .from("videos")
        .update({ video_url: "" })
        .eq("id", video.id);

    if (error) {

        alert(error.message);

        return;

    }

    alert("Video deleted.");

    await loadVideos();

    renderAdminVideos();

}


// SETTINGS FORM

function fillSettingsForm() {

    if (!settings) return;

    document.getElementById("editName").value =
        settings.owner_name || "";

    document.getElementById("editRole").value =
        settings.role || "";

    document.getElementById("editInstagram").value =
        settings.instagram || "";

    document.getElementById("editInstagramUrl").value =
        settings.instagram_url || "";

    document.getElementById("editContactName").value =
        settings.contact_name || "";

    document.getElementById("editEmail").value =
        settings.email || "";

    document.getElementById("editPhone").value =
        settings.phone || "";

    document.getElementById("editDrive").value =
        settings.drive_url || "";

}


// SAVE SETTINGS

document.getElementById("saveSettings").onclick =
async function () {

    const { data: authData } = await db.auth.getUser();

    if (!authData.user || authData.user.id !== OWNER_UID) {

        alert("Owner login required.");

        return;

    }

    if (!settings) {

        alert("Settings row not found.");

        return;

    }

    const values = {

        owner_name:
            document.getElementById("editName").value,

        role:
            document.getElementById("editRole").value,

        instagram:
            document.getElementById("editInstagram").value,

        instagram_url:
            document.getElementById("editInstagramUrl").value,

        contact_name:
            document.getElementById("editContactName").value,

        email:
            document.getElementById("editEmail").value,

        phone:
            document.getElementById("editPhone").value,

        drive_url:
            document.getElementById("editDrive").value

    };

    const { data, error } = await db
    .from("site_settings")
    .update(values)
    .eq("id", 1)
    .select();

if (error) {
    document.getElementById("settingsMessage").textContent =
        error.message;
    return;
}

if (!data || data.length === 0) {
    document.getElementById("settingsMessage").textContent =
        "Settings update failed. Check Supabase permissions.";
    return;
}

document.getElementById("settingsMessage").textContent =
    "Settings saved successfully!";

await loadSettings();
    if (error) {

        document.getElementById("settingsMessage").textContent =
            error.message;

        return;

    }

    document.getElementById("settingsMessage").textContent =
        "Settings saved successfully!";

    await loadSettings();

};


// LOGOUT

document.getElementById("logoutButton").onclick =
async function () {

    await db.auth.signOut();

    dashboard.style.display = "none";

    alert("Logged out successfully.");

};


// INITIAL LOAD

async function initializeWebsite() {

    await loadSettings();

    await loadVideos();

}

initializeWebsite();
