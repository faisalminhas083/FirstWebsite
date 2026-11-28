/* ==================================================================
   STATE (loaded second)
   The data kept in the browser, and how server records are converted for the screens.
   ================================================================== */

/* Who is logged in (null = nobody) and whether the first Admin still has to be created */
let currentUser = null;
let needsSetup = false;

/* The lists shown on screen (filled by loadAll() in navigation.js after login) */
let gatePasses = [];
let vehicles = [];
let duties = [];
let adminUsers = [];
let passwordRequests = [];

/* Convert records from the server into what the screens use */
const fromApiPass = r => ({
    id: r.id,
    person: r.person,
    cnic: r.cnic,
    phone: r.phone,
    address: r.address,
    department: r.department,
    type: r.type,
    approved: r.approvedBy,
    items: r.items,
    date: formatDate(r.createdAt)
});

const fromApiDuty = r => ({
    id: r.employeeId,
    name: r.name,
    location: r.location,
    shift: r.shift,
    date: formatDate(r.createdAt)
});

const fromApiVehicle = r => ({
    id: r.id,
    number: r.number,
    driver: r.driver,
    type: r.type,
    movement: r.movement,
    purpose: r.purpose,
    returned: Boolean(r.returned),
    returnedAt: r.returnedAt ? formatDate(r.returnedAt) : null,
    date: formatDate(r.createdAt)
});

