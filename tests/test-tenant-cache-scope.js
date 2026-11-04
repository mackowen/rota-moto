'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../tenant-cache-scope.js'), 'utf8');
const window = {};
vm.runInNewContext(source, { window, Object, Array });
const races = [
  { id: 'own', companyId: 'tenant-a', driverId: 'driver-a' },
  { id: 'other-driver', companyId: 'tenant-a', driverId: 'driver-b' },
  { id: 'foreign', companyId: 'tenant-b', driverId: 'driver-a' },
  { id: 'unscoped', driverId: 'driver-a' },
  { id: 'local-only', companyId: 'company_local', driverId: 'driver-a' }
];
assert.deepEqual(window.RotaMotoTenantCacheScope.forCompany(races, 'tenant-a').map(row => row.id), ['own', 'other-driver']);
assert.deepEqual(window.RotaMotoTenantCacheScope.forDriver(races, 'tenant-a', 'driver-a').map(row => row.id), ['own']);
assert.deepEqual([...window.RotaMotoTenantCacheScope.forDriver(races, 'tenant-a', null)], []);
console.log('Motoboy tenant cache scope: PASS (foreign tenants, other drivers, unscoped and local-only records stay hidden)');
