const { PrismaClient } = require("@prisma/client");
const passwordUtil = require("../src/utils/password.util");

const prisma = new PrismaClient();

const roles = [
  {
    name: "admin",
    description: "Manages users, crops, markets, and system data.",
  },
  {
    name: "analyst",
    description: "Reviews market data and prediction results.",
  },
  {
    name: "farmer",
    description: "Views market prices, forecasts, and crop advisory.",
  },
];

const users = [
  {
    fullName: "Test Admin",
    email: "test@admin.com",
    role: "admin",
    password: process.env.SEED_ADMIN_PASSWORD || "Admin@123",
  },
  {
    fullName: "Test Farmer",
    email: "test@farmer.com",
    role: "farmer",
    password: process.env.SEED_FARMER_PASSWORD || "Farmer@123",
  },
  {
    fullName: "Test Analyst",
    email: "test@analyst.com",
    role: "analyst",
    password: process.env.SEED_ANALYST_PASSWORD || "Analyst@123",
  },
];

async function main() {
  for (const role of roles) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description },
      create: role,
    });
  }

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        fullName: user.fullName,
        passwordHash: await passwordUtil.hash(user.password),
        isActive: true,
        deletedAt: null,
        role: { connect: { name: user.role } },
      },
      create: {
        fullName: user.fullName,
        email: user.email,
        passwordHash: await passwordUtil.hash(user.password),
        role: { connect: { name: user.role } },
      },
    });
  }

  console.log(`Seeded ${roles.length} roles and ${users.length} users.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
