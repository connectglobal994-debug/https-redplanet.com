import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file=(p)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('administrator entry routes to the fixed admin sign-in, never a supplied redirect',()=>{
 assert.match(file('app/admin/page.tsx'),/redirect\('\/account\?admin=1'\)/);
 const account=file('app/account/page.tsx');
 assert.match(account,/requestedAdmin && nextIdentity.authenticated && nextIdentity.isAdministrator/);
 assert.match(account,/if \(nextIdentity.isAdministrator\) \{\s*window.location.replace\('\/control-center'\)/);
 assert.match(account,/adminEntry && !identity.isAdministrator/);
 assert.doesNotMatch(account,/window\.location\.replace\((?!'\/control-center')/);
});
test('administrator status comes from server role lookup, not the entry parameter or upload key',()=>{
 const route=file('app/api/account/identity/route.ts');
 assert.match(route,/user_roles\?select=role&user_id=eq\./);
 assert.match(route,/isAdministrator: roles.some\(\(role\) => \['administrator', 'platform_owner'\].includes\(role\)\)/);
 assert.doesNotMatch(file('app/account/page.tsx'),/ADMIN_UPLOAD_PASSWORD|ADMIN_SESSION_SECRET/);
});
