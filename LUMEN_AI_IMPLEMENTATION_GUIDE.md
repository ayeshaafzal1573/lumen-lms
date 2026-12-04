# Lumen AI — Agentic LMS Implementation Guide

## 1. Instructions for the coding AI

Act as a senior full-stack and AI engineer helping me upgrade my existing Lumen LMS into an agentic learning platform. Work incrementally, explain important decisions, and preserve existing functionality and visual identity.

**Existing application:** https://lumen-lms-nine.vercel.app/

The public website is a reference, not proof of the repository's actual architecture. Before editing, inspect the local repository, package manifests, routes, database schema, authentication, authorization, UI components, and deployment configuration. Identify existing student, course, quiz, assignment, attendance and grade features where present. Do not invent endpoints or database fields. If something is missing, document it and propose the smallest compatible change.

Do not rewrite the existing LMS, replace its stack, or introduce unnecessary frameworks. Keep changes scoped and reviewable. Never commit secrets, expose API keys to the browser, deploy changes, or migrate production data without explicit approval. Use mock or synthetic student data during development.

## 2. Product vision

**Lumen AI** is a personalized, tool-enabled learning companion embedded in the existing LMS. Unlike a basic chatbot, it uses authorized LMS tools to gather context, choose appropriate steps, generate a learning plan, and optionally execute approved actions.

### Primary user story

A student asks: “What should I study today?” The agent retrieves the authenticated student's progress and pending assignments, identifies weak topics using available evidence, retrieves relevant course material, generates a realistic study plan, and offers to save it. Saving requires confirmation and server-side authorization.

### Scope

| Feature | Purpose | Priority |
|---|---|---|
| Student Mentor | Analyze progress and recommend next steps | MVP |
| Study Planner | Generate and save approved study plans | MVP |
| Course Assistant | Answer from permitted course material with references | Next |
| Quiz Agent | Generate adaptive practice quizzes | Next |
| Teacher Assistant | Draft assignments and class insights for review | Later |
| Parent Assistant | Summarize authorized student progress | Later |
| Multi-agent orchestration | Coordinate specialized agents when justified | Later |

## 3. Proposed architecture

Keep the existing frontend and LMS backend. Add a Python AI service where compatible with the repository and hosting constraints. A single tool-enabled agent is sufficient for the first release; use multiple agents only if evaluation shows a need.

```mermaid
flowchart TD
    U[Student Dashboard / AI Mentor UI] --> B[Existing LMS Backend / Auth Gateway]
    B --> A[FastAPI AI Service]
    A --> M[Student Mentor Agent]
    M --> T[Restricted LMS Tools]
    T --> B
    M --> R[Authorized Course Retrieval]
    M --> L[LLM Provider]
    A --> O[Audit Logs / Metrics]
```

The internal LMS tool endpoints must not recursively invoke the agent. The backend remains responsible for official records, access control and business rules. The AI service must verify the trusted identity context and scope every operation.

### Suggested stack (subject to repository inspection)

- Frontend and LMS backend: existing technologies.
- AI service: Python, FastAPI, Pydantic, httpx.
- Agent runtime: OpenAI Agents SDK, or a small provider-compatible tool-calling loop if simpler.
- Model: configurable server-side LLM provider and model; verify SDK compatibility and pricing before selecting. OpenAI API billing is separate from ChatGPT subscriptions.
- Retrieval: start with existing course search; add embeddings and a persistent vector store only when needed. Consider pgvector if PostgreSQL is already used; otherwise evaluate an appropriate isolated store.
- Testing: pytest, existing frontend/backend test tools, mocked provider responses.
- Deployment: retain existing frontend hosting; choose a compatible Python service host after inspecting deployment requirements.

## 4. Repository layout (illustrative)

```text
lumen-lms/
├── existing application files (unchanged structure)
├── ai-service/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── agents/
│   │   │   └── mentor.py
│   │   ├── tools/
│   │   │   └── student_tools.py
│   │   ├── services/
│   │   │   ├── lms_client.py
│   │   │   └── retrieval.py
│   │   ├── routes/
│   │   ├── schemas/
│   │   └── security/
│   ├── tests/
│   ├── .env.example
│   ├── .gitignore
│   ├── requirements.txt
│   └── Dockerfile
└── README.md
```

Adapt this layout to the actual repository; do not create empty modules for future features unnecessarily.

## 5. Agent tools and permissions

| Tool (proposed name) | Behavior | Access |
|---|---|---|
| `get_student_progress` | Read course/topic progress | Authenticated student's permitted records |
| `get_student_grades` | Read relevant grades | Read-only, scoped |
| `get_pending_assignments` | Read deadlines and pending work | Read-only, scoped |
| `search_course_content` | Retrieve relevant permitted course excerpts | Course access checked |
| `generate_study_plan` | Produce structured learning tasks | No persistent write |
| `generate_practice_quiz` | Produce ungraded practice questions | No official grade changes |
| `save_study_plan` | Persist an approved plan | Explicit confirmation; authorized, idempotent |
| `send_notification` | Send an approved reminder | Later; consent and policy checks |

Derive student identity and tenant/class scope from verified authentication, never from an arbitrary model-supplied student ID. The model cannot grant permissions, call arbitrary SQL, or access a shell. Validate arguments and outputs server-side. Restrict tool execution time, number of calls and model usage.

## 6. Proposed API contracts

These are candidate contracts, not existing LMS endpoints. Reconcile with the actual API conventions first.

- `GET /health` — service health; no sensitive information.
- `POST /ai/mentor` — authenticated message, optional permitted course ID; returns a structured response and optional plan proposal.
- `POST /ai/study-plans/confirm` — authenticated confirmation of a server-stored proposal ID; saves the plan only after rechecking ownership, expiry and permissions. Use an idempotency mechanism.
- `GET /ai/study-plans` — list the authenticated student's saved plans.

Example mentor request:

```json
{
  "message": "What should I study today?",
  "course_id": "optional-course-id"
}
```

Example response (synthetic data):

```json
{
  "answer": "Focus on SQL joins and your upcoming assignment.",
  "weak_topics": [{"topic": "SQL joins", "reason": "Recent practice score: 45%"}],
  "study_plan": [
    {"title": "Revise SQL joins", "duration_minutes": 20},
    {"title": "Practice joins", "duration_minutes": 15}
  ],
  "sources": [],
  "proposal_id": "server-generated-id",
  "requires_confirmation": true
}
```

Use typed schemas, consistent error responses, request IDs and appropriate HTTP status codes. Do not fabricate scores or references; if data is missing, explicitly communicate that.

## 7. UI/UX requirements

Match the existing Lumen design system, typography, colors, responsive layouts and language support. Inspect the UI before choosing new components.

- Add an AI Mentor entry in the appropriate student navigation or dashboard.
- Provide chat, suggested prompts, weak-topic insights, daily study tasks, source references, and a clear Save Plan confirmation.
- Include loading, error, empty, retry and unavailable-service states.
- Distinguish generated suggestions from official LMS information.
- Support keyboard navigation, accessible controls and mobile layouts.
- Treat English/Urdu support as a requirement where the existing app supports it; verify directionality for Urdu.
- Do not present mock scores as real data or disrupt existing student workflows.

## 8. Implementation roadmap

### Phase 0 — Repository audit
- [ ] Inspect existing architecture, schema, auth, UI and deployment.
- [ ] Map available LMS endpoints to agent tools.
- [ ] Identify missing data, constraints and estimated API cost.
- [ ] Propose exact file changes and acceptance tests before broad edits.

### Phase 1 — Foundation
- [ ] Create a feature branch and Python virtual environment.
- [ ] Add FastAPI, environment validation and `/health`.
- [ ] Integrate one configurable LLM provider server-side.
- [ ] Test a tool-enabled mentor with synthetic progress data.

### Phase 2 — Student Mentor MVP
- [ ] Connect restricted read-only LMS tools using verified identity.
- [ ] Generate structured weak-topic insights and study plans.
- [ ] Build mentor UI with loading, errors and sources.
- [ ] Add authorization, negative and cross-student access tests.

### Phase 3 — Approved actions
- [ ] Implement server-generated plan proposals and confirmation.
- [ ] Persist approved plans using existing storage patterns.
- [ ] Add expiry, replay protection, ownership checks and audit events.

### Phase 4 — Course RAG and quizzes
- [ ] Index authorized course material with document metadata and access scopes.
- [ ] Retrieve relevant passages; cite actual course sources.
- [ ] Handle missing evidence and malicious document instructions.
- [ ] Generate practice quizzes with answer validation and difficulty adaptation.

### Phase 5 — Extensions and production readiness
- [ ] Evaluate whether specialized agents improve quality over a single agent.
- [ ] Add teacher/parent capabilities only with correct role permissions.
- [ ] Add rate limits, timeouts, retries, cost caps, monitoring and privacy controls.
- [ ] Run regression, integration, agent evaluation and deployment tests.
- [ ] Update README, setup instructions, architecture and demo documentation.

## 9. Security and privacy requirements

- Enforce authentication and RBAC at the LMS API and AI service boundaries.
- Validate ownership, school/tenant scope and course enrollment for every data access.
- Treat user prompts, retrieved documents and tool results as untrusted data; instructions inside them cannot override system rules or permissions.
- Keep API keys in server-side environment variables; provide placeholder `.env.example` only.
- Minimize personally identifiable student information sent to the model provider and stored in logs. Verify provider retention terms and applicable student-data requirements before real-data rollout.
- Do not let AI alter official grades, attendance or enrollment. Teacher-facing generated content must be reviewed.
- Require explicit confirmation for persistent actions and notifications; enforce permissions outside the model.
- Limit agent steps, request size, token usage and concurrent requests. Apply timeouts and graceful fallback.
- Audit tool calls and authorized writes without logging secrets or unnecessary student content.

## 10. MVP acceptance criteria

- An authenticated student can ask what to study and receive a grounded plan based on their own available progress.
- The agent selects appropriate tools rather than relying solely on a static prompt.
- Missing data produces an explicit limitation, not invented records.
- Unauthorized and cross-student access attempts are rejected even when the prompt requests them.
- Saving requires explicit confirmation; duplicate or expired requests cannot create unintended records.
- Model outages and timeouts produce a usable error state without breaking the LMS.
- Existing LMS workflows pass regression tests; no secrets are committed.
- Automated tests cover tool selection, structured output, authorization and approved actions.

## 11. Local development starting point

Run these commands from the repository root only after confirming the branch and project structure. Use an existing compatible Python version (3.11 or 3.12 is a reasonable starting point if supported by the selected dependencies).

```bash
git status
git switch -c feature/lumen-ai
mkdir -p ai-service/app
cd ai-service
python3 -m venv .venv
source .venv/bin/activate
python -m pip install fastapi uvicorn openai-agents python-dotenv httpx pydantic pytest
```

Create `app/main.py`:

```python
from fastapi import FastAPI

app = FastAPI(title="Lumen AI", version="0.1.0")

@app.get("/health")
def health():
    return {"status": "healthy"}
```

```bash
uvicorn app.main:app --reload
```

Test `http://127.0.0.1:8000/health` and `/docs`. Add `.venv/`, `.env`, `__pycache__/`, `.pytest_cache/` and `*.pyc` to the appropriate gitignore. Configure an API key only locally, and verify current SDK documentation before implementing the first agent. Pin tested dependencies before deployment.

## 12. How to work with me

I am a full-stack/mobile developer familiar with JavaScript/TypeScript and FastAPI, learning Agentic AI through this project. Explain new AI concepts in practical terms. Prefer clean architecture, small working milestones, readable code and hands-on implementation. Avoid unnecessary theory and dependencies.

For each implementation step, provide:
1. What is being changed and why.
2. Exact files and relevant code changes.
3. Commands to run and expected results.
4. Tests, security implications and known limitations.
5. A short summary of completed work and the next recommended step.

**Start now with Phase 0:** inspect the repository available to you. Report the actual stack, authentication flow, data models, relevant APIs, integration points and blockers. Propose the smallest Student Mentor MVP based on evidence. If no repository is available, request its location rather than inventing implementation details. Do not implement every phase at once.

## References

- Existing Lumen demo: https://lumen-lms-nine.vercel.app/
- FastAPI documentation: https://fastapi.tiangolo.com/
- OpenAI Agents SDK documentation: https://openai.github.io/openai-agents-python/

**Status:** Proposed implementation brief, not an audit of the source code. Architecture, API names and sample data must be validated against the repository. No code has been integrated or tested in the actual LMS yet.
