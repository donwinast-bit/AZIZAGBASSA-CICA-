# AZIZAGBASSA — Security Specification (RBAC: Propriétaire + Éditeurs choisis)

## 1. Data Invariants
1. **Propriétaire principal (`isOwnerAdmin`)**: seul le compte Google vérifié `donwinastattiogbe@gmail.com` (`email_verified == true`) peut ajouter, suspendre, modifier ou retirer des personnes dans `/authorizedEditors/{editorKey}`.
2. **Éditeurs choisis (`canEdit`)**: seul le propriétaire principal OU une personne ayant son adresse e-mail vérifiée enregistrée avec `active == true` dans `/authorizedEditors/{editorKey}` peut créer, modifier ou supprimer `/settings/group`, `/contacts/{contactId}` et `/tips/{tipId}`.
3. **Isolation des e-mails (PII)**: aucun visiteur ni éditeur ne peut lister `/authorizedEditors`. Un utilisateur connecté ne peut lire (`get`) que son propre document pour savoir s'il dispose des droits d'édition.
4. **Visiteurs & membres (lecture seule)**: lecture uniquement de `/settings/group` et des documents publiés (`isPublished == true`) dans `/contacts` et `/tips`. Zéro droit d'écriture.
5. **Validation stricte**: `groupLink` vide ou `https://...`, numéros de téléphone filtrés par regex, tableaux bornés à 12 éléments, clés inconnues refusées (`hasOnly`), `ownerId`/`createdAt`/`addedBy` immuables, `updatedAt == request.time`.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated write to `/settings/group`.
2. Regular signed-in member (not in `/authorizedEditors`) updating `/settings/group.groupLink`.
3. Suspended editor (`active: false` in `/authorizedEditors`) writing to `/tips/t1`.
4. Spoofed email with `email_verified: false` matching owner email writing to `/authorizedEditors/e1`.
5. Chosen editor attempting to add another editor to `/authorizedEditors/e2`.
6. Chosen editor attempting to list `/authorizedEditors`.
7. Owner writing `groupLink: "javascript:alert(1)"` to `/settings/group`.
8. Editor injecting shadow field `isVerified: true` into `/contacts/c1`.
9. Editor injecting 2000-character document ID into `/tips/{tipId}`.
10. Editor creating a contact with invalid phone characters (`<script>`).
11. Editor updating `/contacts/c1` attempting to mutate `ownerId`.
12. Public visitor reading an unpublished draft tip (`isPublished: false`).
