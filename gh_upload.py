import os, json, base64, urllib.request, urllib.error, sys

TOKEN = os.environ.get("GH_TOKEN", "")
REPO = "theron-mz/fitforge"
BASE = "https://api.github.com"

def api(path, method="GET", payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Authorization", "Bearer " + TOKEN)
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("Content-Type", "application/json")
    req.add_header("User-Agent", "fitforge-upload")
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        return {"error_http": e.code, "message": body[:300]}

files = []
for root, dirs, fs in os.walk("."):
    dirs[:] = [d for d in dirs if d != ".git"]
    for f in fs:
        p = os.path.join(root, f)
        rel = os.path.relpath(p, ".").replace(os.sep, "/")
        files.append((rel, p))
print("待上传 %d 个文件" % len(files))

tree = []
for i, (rel, p) in enumerate(files):
    with open(p, "rb") as fh:
        content = base64.b64encode(fh.read()).decode()
    r = api("/repos/%s/git/blobs" % REPO, "POST", {"content": content, "encoding": "base64"})
    if "sha" not in r:
        print("blob 失败 %s: %s" % (rel, r.get("message") or r.get("error_http"))); sys.exit(1)
    tree.append({"path": rel, "mode": "100644", "type": "blob", "sha": r["sha"]})
    if (i+1) % 20 == 0: print("  blobs %d/%d" % (i+1, len(files)))

tr = api("/repos/%s/git/trees" % REPO, "POST", {"tree": tree})
if "sha" not in tr:
    print("tree 失败:", tr.get("message") or tr.get("error_http")); sys.exit(1)

ref = api("/repos/%s/git/ref/heads/main" % REPO)
parent = ref["object"]["sha"]
cm = api("/repos/%s/git/commits" % REPO, "POST", {
    "message": "铁馆 FITFORGE：小程序、本地版与健身教练技能包",
    "tree": tr["sha"], "parents": [parent]
})
if "sha" not in cm:
    print("commit 失败:", cm.get("message") or cm.get("error_http")); sys.exit(1)
upd = api("/repos/%s/git/refs/heads/main" % REPO, "PATCH", {"sha": cm["sha"], "force": False})
if "object" in upd:
    print("推送成功！commit:", cm["sha"][:8])
else:
    print("ref 更新失败:", upd.get("message") or upd.get("error_http")); sys.exit(1)
