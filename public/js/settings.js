const apiKeyInput = document.getElementById("apiKey");
const pteroUrlInput = document.getElementById("pteroUrl");
const treeInput = document.getElementById("tree");
const jsonStatus = document.getElementById("jsonStatus");
const saveBtn = document.getElementById("saveBtn");
const banner = document.getElementById("banner");
const keyHint = document.getElementById("keyHint");

document.getElementById("exampleToggle").addEventListener("click", () => {
    const block = document.getElementById("exampleBlock");
    block.style.display = block.style.display === "block" ? "none" : "block";
});

function showBanner(kind, msg) {
    banner.className = `banner ${kind}`;
    banner.textContent = msg;
    banner.style.display = "block";
}

function validateTree() {
    const raw = treeInput.value.trim();
    if (!raw) {
        jsonStatus.textContent = "";
        saveBtn.disabled = false;
        return true;
    }
    try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) throw new Error("must be a JSON array");
        jsonStatus.textContent = `✓ Valid JSON - ${parsed.length} top-level categor${parsed.length === 1 ? "y" : "ies"}`;
        jsonStatus.className = "json-status valid";
        saveBtn.disabled = false;
        return true;
    } catch (e) {
        jsonStatus.textContent = `✗ Invalid JSON: ${e.message}`;
        jsonStatus.className = "json-status invalid";
        saveBtn.disabled = true;
        return false;
    }
}

treeInput.addEventListener("input", validateTree);

async function loadCurrent() {
    try {
        const cfg = await (await fetch("/api/config")).json();
        pteroUrlInput.value = cfg.pteroUrl || "";
        treeInput.value = JSON.stringify(cfg.tree || [], null, 2);
        keyHint.textContent = cfg.hasApiKey
            ? "// A key is currently set. Leave blank to keep it, or type a new one to replace it."
            : "// No key set yet.";
        validateTree();
    } catch (e) {
        showBanner("error", `Could not load current settings: ${e.message}`);
    }
}

document
    .getElementById("settingsForm")
    .addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!validateTree()) return;

        let tree;
        try {
            tree = treeInput.value.trim() ? JSON.parse(treeInput.value) : [];
        } catch {
            return; // validateTree already surfaced the error
        }

        saveBtn.disabled = true;
        saveBtn.textContent = "Saving...";
        try {
            const res = await fetch("/api/config", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    apiKey: apiKeyInput.value,
                    pteroUrl: pteroUrlInput.value,
                    tree,
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Save failed");
            showBanner("success", "✓ Settings saved.");
            apiKeyInput.value = "";
            await loadCurrent();
        } catch (e) {
            showBanner("error", `✗ ${e.message}`);
        } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = "Save Settings";
        }
    });

document.addEventListener("DOMContentLoaded", loadCurrent);
