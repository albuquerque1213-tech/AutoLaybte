# Especificação de Segurança — AutoLaByte Firestore (RBAC)

## 1. Invariantes de Dados e Controle de Acesso

1. **Lista de Autorização (`/allowed_users/{userEmail}`)**:
   - Somente contas Google com `email_verified == true` autenticadas e ativas (`active == true`) na coleção `allowed_users` (ou o Admin Master `albuquerque1213@gmail.com`) podem acessar dados da aplicação.
   - Um usuário comum autenticado só pode ler (`get`) o próprio registro `/allowed_users/{meuEmail}` para verificar autorização; listagem (`list`), criação, edição e remoção em `/allowed_users` são restritas exclusivamente ao `ADMIN`.
   - O Admin Master `albuquerque1213@gmail.com` possui acesso `ADMIN` irrestrito garantido diretamente nas regras (`isMasterEmail()`), nunca pode ser excluído (`allow delete` bloqueia `userEmail == 'albuquerque1213@gmail.com'`) e nunca pode ter `role != 'ADMIN'`, `active != true` ou `isMaster != true`.
   - Usuários não-Master nunca podem receber `isMaster == true` ou alterar `email` / `isMaster` / `createdAt`.
2. **Coleção de Veículos (`/vehicles/{vehicleId}`)**:
   - **Leitura (`get`, `list`)**: permitida apenas para usuários ativos autorizados (`ADMIN`, `EDITOR` ou `VIEWER`). Contas Google não listadas ou inativas recebem `PERMISSION_DENIED`.
   - **Criação e Edição (`create`, `update`)**: permitidas apenas para `ADMIN` e `EDITOR` ativos, com validação integral de schema (`isValidVehicle`), `ownerId == request.auth.uid` na criação e imutabilidade de `id`, `ownerId` e `createdAt` na atualização.
   - **Exclusão (`delete`)**: permitida apenas para `ADMIN` ativo.
   - **Estado Terminal (`vendido`)**: somente `ADMIN` pode alterar registros já marcados como `vendido` (via override administrativo), bloqueando edições por `EDITOR` após a venda concluída.
   - **Integridade Temporal e Estrutural**: `createdAt` e `updatedAt` exigem `request.time`; `expenses` limitado a 30 itens; campos extras ("ghost fields") rejeitados via `hasAll` + `hasOnly` e `affectedKeys().hasOnly(...)`.

## 2. Payloads Adversariais ("Dirty Dozen")

1. **Unauthenticated Access**: leitura ou escrita sem `request.auth`. Esperado: `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: `email = 'albuquerque1213@gmail.com'` com `email_verified = false`. Esperado: `PERMISSION_DENIED`.
3. **Unauthorized Google Account**: usuário Google autenticado e verificado fora de `allowed_users` lendo `/vehicles`. Esperado: `PERMISSION_DENIED`.
4. **Inactive User Read/Write**: usuário em `allowed_users` com `active: false` tentando ler ou editar `/vehicles`. Esperado: `PERMISSION_DENIED`.
5. **PII List/Get Enumeration**: usuário `EDITOR` ou `VIEWER` tentando listar `/allowed_users` ou ler registro de outro usuário. Esperado: `PERMISSION_DENIED`.
6. **Privilege Escalation (Self-Admin)**: usuário não-Admin tentando criar ou atualizar o próprio documento em `/allowed_users` com `role: 'ADMIN'` ou `isMaster: true`. Esperado: `PERMISSION_DENIED`.
7. **Master Admin Deletion/Demotion**: qualquer `ADMIN` tentando excluir `albuquerque1213@gmail.com` ou alterar seu `role` para `EDITOR`/`VIEWER` ou `active: false`. Esperado: `PERMISSION_DENIED`.
8. **VIEWER Mutation**: usuário `VIEWER` tentando criar, editar ou excluir um veículo em `/vehicles`. Esperado: `PERMISSION_DENIED`.
9. **EDITOR Delete**: usuário `EDITOR` tentando excluir um veículo em `/vehicles`. Esperado: `PERMISSION_DENIED`.
10. **Ghost Field Injection**: payload em `/vehicles` ou `/allowed_users` com campo extra não declarado (ex: `superAdmin: true`). Esperado: `PERMISSION_DENIED`.
11. **Terminal State Bypass by EDITOR**: `EDITOR` tentando modificar um veículo que já está com `status == 'vendido'`. Esperado: `PERMISSION_DENIED`.
12. **Client Timestamp / Owner Spoof**: `createdAt` diferente de `request.time`, `ownerId != request.auth.uid` na criação ou alteração de `ownerId`/`id` na atualização. Esperado: `PERMISSION_DENIED`.
