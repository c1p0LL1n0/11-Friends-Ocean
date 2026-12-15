# 11 Friends Ocean - task in Agentic DSL
# Hackathon: Ultimate AI Game Hackathon (Starfield Labs), submissions close 31 Jan 2027 23:59 CET.
# Judged on: Gameplay, Use of AI, Technical execution, Architecture/code.
# Submission needs: playable build free for judges, README with AI tools/models disclosure,
# public GitHub repo, video up to 5 min, PDF presentation via the submission form.
# Rules: original code/art/music only (no assets from any existing game), no secrets in repo,
# self-contained web build (no runtime downloads), design brief is GAME.md in this repo.
# Current state: Increment 1 playable prototype exists (commit f20ed5b, built in the OpenCode game tab
# while the Band room was idle); docs/submission-checklist.md and docs/video-script.md exist.
# Validate this file: python3 /goinfre/ihavauch/agent-team/dsl/validate_dsl.py task.md --skills-dir /goinfre/ihavauch/agent-team/skills
TEAM eleven-friends-ocean
WORKSPACE /goinfre/ihavauch/eleven-friends-ocean
REPO /goinfre/ihavauch/eleven-friends-ocean
CHECKS /goinfre/ihavauch/eleven-friends-ocean/docs

ROLE visionary TITLE "Visionary" SEAT none SKILLS visionary,product-manager
  OWNS problem framing, success metrics, stream-priority of features
  INPUTS hackathon-brief,prompt
  OUTPUTS brief,priorities
END

ROLE designer TITLE "Product Designer" SEAT none SKILLS product-designer
  OWNS flows, island/friend presentation, HUD and dialogue states
  INPUTS brief,GAME.md
  OUTPUTS flow-notes,state-list
END

ROLE architect TITLE "Architect" SEAT none SKILLS architect
  OWNS world model, quest/state contracts, performance budget
  INPUTS brief,GAME.md
  OUTPUTS design-notes,risk-list
END

ROLE planner TITLE "Planner (lead)" SEAT @42viri/planner SKILLS planner,product-manager
  OWNS decomposition, sequencing, handoffs, freeze gates, final report and submission form fields
  INPUTS task.md,GAME.md,README.md
  OUTPUTS tasks,handoffs,report
END

ROLE coder TITLE "GameDev Client Engineer" SEAT @42viri/coder SKILLS game-client-engineer,gamedev-backend-engineer,frontend-engineer,qa-engineer
  OWNS implementation in the repository root (web build), local smoke tests, commits
  INPUTS GAME.md,handoffs
  OUTPUTS commit,evidence,build
END

ROLE reviewer TITLE "Validator" SEAT @42viri/reviewer SKILLS validator,qa-engineer
  OWNS independent playable-build verification from the exact commit
  INPUTS commit,GAME.md,evidence
  OUTPUTS verdict
END

ROLE watcher TITLE "Seat Watcher" SEAT @42viri/watcher SKILLS devops-engineer
  OWNS seat model and quota health reports
  INPUTS room,logs
  OUTPUTS health-report
END

# Increment 1 is the already-built sailing prototype (f20ed5b). Later stages extend the same root folder.
STAGE 1 SPEC /goinfre/ihavauch/eleven-friends-ocean/GAME.md FOLDER .
  BUILDER coder
  VERIFIER reviewer
  GATE verifier-accept
  FREEZE .
END

STAGE 2 SPEC /goinfre/ihavauch/eleven-friends-ocean/GAME.md FOLDER .
  BUILDER coder
  VERIFIER reviewer
  GATE verifier-accept
  FREEZE .
END

STAGE 3 SPEC /goinfre/ihavauch/eleven-friends-ocean/GAME.md FOLDER .
  BUILDER coder
  VERIFIER reviewer
  GATE verifier-accept
  FREEZE .
END

STAGE 4 SPEC /goinfre/ihavauch/eleven-friends-ocean/README.md FOLDER .
  BUILDER coder
  VERIFIER reviewer
  GATE verifier-accept
  FREEZE .
END

HANDOFF planner -> coder WITH spec,tasks
HANDOFF coder -> planner WITH commit,evidence
HANDOFF planner -> reviewer WITH commit,spec,evidence
HANDOFF reviewer -> planner WITH verdict
HANDOFF visionary -> planner WITH brief,priorities
HANDOFF designer -> coder WITH flow-notes,state-list
HANDOFF architect -> planner WITH design-notes,risk-list
PARALLEL reviewer WHILE coder checks
FAILURE quota-hit -> report-evidence ROLE watcher
FAILURE rejection -> return-to-builder ROLE planner
FAILURE rights-risk -> remove-and-replace ROLE reviewer

# Submission artifacts for the Starfield Labs form (team name, project description,
# PDF presentation, demo video link, playable build link, public repo URL).
SUBMIT playable-build PATH index.html DUE 2027-01-31 OWNER coder
SUBMIT ai-use-readme PATH README.md DUE 2027-01-31 OWNER planner
SUBMIT public-repo PATH https://github.com/c1p0LL1n0/11-Friends-Ocean DUE 2026-12-15 OWNER planner
SUBMIT video PATH docs/video-script.md DUE 2027-01-31 OWNER planner
SUBMIT presentation PATH docs/presentation.pdf DUE 2027-01-31 OWNER visionary
