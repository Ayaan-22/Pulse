# 📚 Pulse Documentation Directory

Welcome to the documentation repository for Pulse. All project specifications, security implementation guides, API references, and phase roadmaps have been organized into the following categories:

---

## 📑 Table of Contents

- [API Documentation](#-api-documentation)
- [SRS & Specifications](#-srs--specifications)
- [Security & Encryption](#-security--encryption)
  - [End-to-End Encryption (E2EE)](#end-to-end-encryption-e2ee)
  - [OAuth Authentication](#oauth-authentication)
- [Implementation Roadmaps & Phases](#-implementation-roadmaps--phases)

---

## 🌐 API Documentation

Located in [`api/`](./api/):
- **[`API_DOCUMENTATION.md`](./api/API_DOCUMENTATION.md)**: Complete backend API documentation covering architecture, database models, REST endpoints, WebSocket events, and error handling.

---

## 📋 SRS & Specifications

Located in [`srs/`](./srs/):
- **[`SRS.md`](./srs/SRS.md)**: Authoritative Software Requirements Specification (SRS) for the Web-Based Chat Application.
- **[`SRS_QUICK_REFERENCE.md`](./srs/SRS_QUICK_REFERENCE.md)**: Concise quick-reference guide summarizing key requirements and modules.
- **[`SRS_COMPLIANCE_ANALYSIS.md`](./srs/SRS_COMPLIANCE_ANALYSIS.md)**: Full compliance audit matrix comparing implementation details against SRS requirements.
- **[`Audit_Prompt.txt`](./srs/Audit_Prompt.txt)**: Prompt used for AI-assisted SRS compliance audits and gap analysis.

---

## 🔐 Security & Encryption

Located in [`security/`](./security/):

### End-to-End Encryption (E2EE)
Located in [`security/e2ee/`](./security/e2ee/):
- **[`E2EE_COMPLETE.md`](./security/e2ee/E2EE_COMPLETE.md)**: High-level overview of the completed E2EE implementation.
- **[`E2EE_FRONTEND_INTEGRATION_COMPLETE.md`](./security/e2ee/E2EE_FRONTEND_INTEGRATION_COMPLETE.md)**: Detailed report on frontend integration of ECDH/AES-GCM encryption.
- **[`E2EE_IMPLEMENTATION_NOTES.md`](./security/e2ee/E2EE_IMPLEMENTATION_NOTES.md)**: Technical notes, cryptographic primitives, and architecture decisions for E2EE.
- **[`ENCRYPTED_MEDIA_STORAGE_COMPLETE.md`](./security/e2ee/ENCRYPTED_MEDIA_STORAGE_COMPLETE.md)**: Media upload encryption, client-side encryption/decryption, and secure storage notes.

### OAuth Authentication
Located in [`security/oauth/`](./security/oauth/):
- **[`OAUTH_SETUP_GUIDE.md`](./security/oauth/OAUTH_SETUP_GUIDE.md)**: Step-by-step setup guide for Google and GitHub OAuth providers.
- **[`OAUTH_QUICK_REFERENCE.md`](./security/oauth/OAUTH_QUICK_REFERENCE.md)**: Quick reference for OAuth endpoints, callbacks, and configuration.
- **[`OAUTH_STATUS.md`](./security/oauth/OAUTH_STATUS.md)**: Current integration status and verification checklist for OAuth flows.

---

## 🚀 Implementation Roadmaps & Phases

Located in [`phases/`](./phases/):
- **[`IMPLEMENTATION_ROADMAP.md`](./phases/IMPLEMENTATION_ROADMAP.md)**: Master project implementation roadmap outlining all milestones.
- **[`PHASE1_COMPLETE_SUMMARY.md`](./phases/PHASE1_COMPLETE_SUMMARY.md)**: Summary of Phase 1 deliverables and verified milestones.
- **[`PHASE1_IMPLEMENTATION_NOTES.md`](./phases/PHASE1_IMPLEMENTATION_NOTES.md)**: Detailed technical notes and changes during Phase 1.
- **[`PHASE2_COMPLETE.md`](./phases/PHASE2_COMPLETE.md)**: Summary of Phase 2 deliverables and verified milestones.
- **[`PHASE2_IMPLEMENTATION_NOTES.md`](./phases/PHASE2_IMPLEMENTATION_NOTES.md)**: Detailed technical notes and changes during Phase 2.
