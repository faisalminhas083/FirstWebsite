/* GET /api/dashboard - the numbers shown on the Dashboard page */
async function summary(ctx) {
    const { vehicles, gatePasses, duties } = ctx.store;

    /* STEP 1 : Count records in MongoDB (all counts run together) and read the 5 latest vehicle movements */
    const [passCount, dutyCount, movements, inCount, outCount, recent] = await Promise.all([
        gatePasses.countDocuments({}),
        duties.countDocuments({}),
        vehicles.countDocuments({}),
        vehicles.countDocuments({ movement: "In" }),
        vehicles.countDocuments({ movement: "Out" }),
        vehicles.find({}).sort({ createdAt: -1, _id: -1 }).limit(5).toArray()
    ]);

    /* STEP 2 : Vehicles inside = entries (In) minus exits (Out), never below 0 */
    return {
        vehiclesInside: Math.max(0, inCount - outCount),
        gatePasses: passCount,
        employeesOnDuty: dutyCount,
        vehicleMovements: movements,
        recentVehicles: recent.map(r => ({
            number: r.number,
            driver: r.driver,
            movement: r.movement,
            createdAt: r.createdAt.toISOString()
        }))
    };
}

module.exports = { summary };
