"""Step 2: collect a user's public GitHub projects."""
import os
import re

import httpx

API = "https://api.github.com"
MAX_READMES = 10
cache = {}  # username -> projects, so repeating a search does not use up GitHub's hourly limit


class GitHubError(Exception):
    """Something went wrong; the message is shown to the user."""


def clean_username(value):
    """Accept 'octocat', '@octocat' or 'https://github.com/octocat'."""
    name = re.sub(r"^(https?://)?(www\.)?github\.com/", "", value.strip(), flags=re.IGNORECASE)
    name = name.lstrip("@").split("/")[0]
    if not re.fullmatch(r"[A-Za-z0-9-]{1,39}", name):
        raise GitHubError("That does not look like a GitHub username.")
    return name


def get_projects(username):
    """Return the user's own projects with the text we can search for skills."""
    name = clean_username(username)
    if name.lower() in cache:
        return cache[name.lower()]

    headers = {"User-Agent": "resume-optimizer", "Accept": "application/vnd.github+json"}
    if os.getenv("GITHUB_TOKEN"):
        headers["Authorization"] = f"Bearer {os.environ['GITHUB_TOKEN']}"

    try:
        with httpx.Client(base_url=API, headers=headers, timeout=15, follow_redirects=True) as client:
            response = client.get(f"/users/{name}/repos", params={"sort": "pushed", "per_page": 100})
            check(response, name)
            # Forks are copies of other people's work, so they are not evidence.
            repos = [repo for repo in response.json() if not repo["fork"]]
            projects = [to_project(repo) for repo in repos]
            for project in projects[:MAX_READMES]:
                project["texts"]["README"] = get_readme(client, name, project["name"])
    except httpx.HTTPError:
        raise GitHubError("Could not reach GitHub. Check your internet connection.")

    cache[name.lower()] = projects
    return projects


def to_project(repo):
    return {
        "name": repo["name"],
        "url": repo["html_url"],
        # Strongest evidence first: GitHub detects the language from the code itself.
        "texts": {
            "main language": repo["language"] or "",
            "topics": ", ".join(repo.get("topics", [])),
            "description": repo["description"] or "",
        },
    }


def get_readme(client, username, repo):
    response = client.get(
        f"/repos/{username}/{repo}/readme", headers={"Accept": "application/vnd.github.raw+json"}
    )
    if response.status_code == 404:  # the project has no README
        return ""
    check(response, username)
    return remove_links(response.text)


def remove_links(text):
    """Drop web addresses, so a link to docker.com does not count as knowing Docker."""
    return re.sub(r"https?://\S+", " ", text)


def check(response, username):
    if response.status_code == 404:
        raise GitHubError(f"GitHub user '{username}' was not found.")
    if response.status_code in (403, 429):
        raise GitHubError("GitHub's hourly limit is used up. Try again later or set GITHUB_TOKEN.")
    if response.status_code == 401:
        raise GitHubError("GitHub rejected the GITHUB_TOKEN. Remove it or create a new one.")
    response.raise_for_status()
