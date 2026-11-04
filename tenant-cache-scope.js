(() => {
  'use strict';

  function forCompany(records, companyId) {
    if (typeof companyId !== 'string' || !companyId) return [];
    return (Array.isArray(records) ? records : []).filter(record => record?.companyId === companyId);
  }

  function forDriver(records, companyId, driverId) {
    if (typeof driverId !== 'string' || !driverId) return [];
    return forCompany(records, companyId).filter(record =>
      record.driverId === driverId || record.motoboyId === driverId || record.bikeId === driverId ||
      record.assignment?.motoboyId === driverId || record.assignment?.driverId === driverId);
  }

  window.RotaMotoTenantCacheScope = Object.freeze({ forCompany, forDriver });
})();
