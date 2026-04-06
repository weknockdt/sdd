import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create user groups
  const adminGroup = await prisma.sysUserGroup.create({
    data: {
      name: 'Administrators',
      role: 'Administrator',
      shortId: 'ADM',
      createdBy: 'system',
    },
  });

  const restaurantGroup = await prisma.sysUserGroup.create({
    data: {
      name: 'Establishments',
      role: 'Establishment',
      shortId: 'EST',
      createdBy: 'system',
    },
  });

  const driverGroup = await prisma.sysUserGroup.create({
    data: {
      name: 'Drivers',
      role: 'Driver',
      shortId: 'DRV',
      createdBy: 'system',
    },
  });

  // Create admin user
  const adminPerson = await prisma.sysPerson.create({
    data: {
      firstName: 'System',
      lastName: 'Admin',
      email: 'admin@weknock.com',
      createdBy: 'system',
    },
  });

  const hashedPassword = await bcrypt.hash('admin123', 10);
  await prisma.sysUser.create({
    data: {
      name: 's.admin',
      password: hashedPassword,
      personId: adminPerson.id,
      groupId: adminGroup.id,
      createdBy: 'system',
    },
  });

  // Create business kinds
  const businessKinds = [
    { name: 'On-Demand', code: 100 },
    { name: 'Exclusive', code: 200 },
    { name: 'Catering', code: 300 },
    { name: 'On-Route', code: 400 },
  ];

  for (const bk of businessKinds) {
    await prisma.businessKind.create({
      data: { ...bk, createdBy: 'system' },
    });
  }

  // Create payment methods
  for (const name of ['Cash', 'Credit Card', 'Debit Card', 'Check', 'Online', 'Zelle', 'Venmo']) {
    await prisma.paymentMethod.create({ data: { name } });
  }

  // Create sample delivery zone
  await prisma.deliveryZone.create({
    data: {
      name: 'Miami-Dade',
      address: 'Miami, FL',
      createdBy: 'system',
    },
  });

  console.log('Seed complete!');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
