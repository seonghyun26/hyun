"""Build RenderCV input in the temporary render directory."""
from html import unescape
from pathlib import Path
import re
import sys

from ruamel.yaml import YAML


def author_name(value):
    name = re.sub(r"<b>(.*?)</b>", r"***\1***", value.strip())
    name = re.sub(r"<sup>([†‡])</sup>", r"#super[\1]", name)
    return unescape(name)


def publication(paper):
    primary, *others = paper["venue"]
    venues = [primary] + [v for v in others if v.get("note")]
    entry = {
        "title": paper["title"],
        "authors": [author_name(a) for a in paper["authors"].split(",")],
        "journal": ", ".join(
            " ".join(filter(None, [v["name"], v.get("note")])) for v in venues
        ),
    }
    arxiv = paper.get("arxiv", "")
    url = primary.get("url") or arxiv or paper.get("page")
    if url:
        entry["url"] = url
    if arxiv.startswith("https://arxiv.org/abs/"):
        identifier = arxiv.split("/abs/")[1]
        entry["doi"] = "10.48550/arXiv." + re.sub(r"v\d+$", "", identifier)
    return entry


if __name__ == "__main__":
    root = Path(__file__).resolve().parent
    yaml = YAML(typ="safe")
    yaml.sort_base_mapping_type_on_output = False
    cv = yaml.load(root / "Seonghyun_Park_CV.yaml")
    papers = yaml.load(root.parent / "_data/publications.yaml")["papers"]
    cv["cv"]["sections"]["Publication"] = [publication(p) for p in papers]
    yaml.dump(cv, Path(sys.argv[1]))
