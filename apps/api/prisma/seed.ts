import "dotenv/config";

import argon2 from "argon2";

import { prisma } from "../src/lib/prisma.js";
import { MatchStatus, Role } from "../src/generated/prisma/client.js";

/**
 * Krikbuzz Live — database seed
 *
 * Run:  bun run db:seed            (from apps/api or repo root)
 *   or: bunx prisma db seed        (via migrations.seed in prisma.config.ts)
 *
 * Idempotent: users are upserted by unique email; matches are matched by
 * their unique seed title (Match has no unique constraint in the schema),
 * then updated — re-running never creates duplicates.
 *
 * Passwords are hashed with argon2id, exactly like auth.service signup.
 *
 * Postman login credentials (POST /api/auth/login):
 *   ADMIN  admin@krikbuzz.live          / Admin@12345
 *   FAN    aarav.sharma@example.com     / FanPass@123
 *   FAN    priya.patel@example.com      / PriyaPass@123
 *   FAN    rohan.mehta@example.com      / RohanPass@123
 *   FAN    sneha.kulkarni@example.com   / SnehaPass@123
 *   FAN    vikram.singh@example.com     / VikramPass@123
 */

interface SeedUser {
    name: string;
    email: string;
    password: string;
    role: Role;
}

interface SeedMatch {
    title: string;
    teamA: string;
    teamB: string;
    venue: string;
    format: string;
    status: MatchStatus;
    scheduledAt: Date;
}

const seedUsers: SeedUser[] = [
    {
        name: "Krikbuzz Admin",
        email: "admin@krikbuzz.live",
        password: "Admin@12345",
        role: Role.ADMIN,
    },
    {
        name: "Aarav Sharma",
        email: "aarav.sharma@example.com",
        password: "FanPass@123",
        role: Role.FAN,
    },
    {
        name: "Priya Patel",
        email: "priya.patel@example.com",
        password: "PriyaPass@123",
        role: Role.FAN,
    },
    {
        name: "Rohan Mehta",
        email: "rohan.mehta@example.com",
        password: "RohanPass@123",
        role: Role.FAN,
    },
    {
        name: "Sneha Kulkarni",
        email: "sneha.kulkarni@example.com",
        password: "SnehaPass@123",
        role: Role.FAN,
    },
    {
        name: "Vikram Singh",
        email: "vikram.singh@example.com",
        password: "VikramPass@123",
        role: Role.FAN,
    },
];

function daysFromNow(days: number): Date {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date;
}

function hoursFromNow(hours: number): Date {
    const date = new Date();
    date.setTime(date.getTime() + hours * 60 * 60 * 1000);
    return date;
}

const seedMatches: SeedMatch[] = [
    // Completed
    {
        title: "India vs Australia, 1st T20I",
        teamA: "India",
        teamB: "Australia",
        venue: "Wankhede Stadium, Mumbai",
        format: "T20",
        status: MatchStatus.COMPLETED,
        scheduledAt: daysFromNow(-3),
    },
    {
        title: "England vs New Zealand, 2nd ODI",
        teamA: "England",
        teamB: "New Zealand",
        venue: "Lord's, London",
        format: "ODI",
        status: MatchStatus.COMPLETED,
        scheduledAt: daysFromNow(-6),
    },
    {
        title: "Australia vs South Africa, 1st Test",
        teamA: "Australia",
        teamB: "South Africa",
        venue: "Newlands, Cape Town",
        format: "TEST",
        status: MatchStatus.COMPLETED,
        scheduledAt: daysFromNow(-10),
    },
    // Live
    {
        title: "Pakistan vs Sri Lanka, 3rd T20I",
        teamA: "Pakistan",
        teamB: "Sri Lanka",
        venue: "Gaddafi Stadium, Lahore",
        format: "T20",
        status: MatchStatus.LIVE,
        scheduledAt: hoursFromNow(-2),
    },
    {
        title: "India vs England, 4th ODI",
        teamA: "India",
        teamB: "England",
        venue: "Eden Gardens, Kolkata",
        format: "ODI",
        status: MatchStatus.LIVE,
        scheduledAt: hoursFromNow(-5),
    },
    // Scheduled
    {
        title: "Australia vs West Indies, 2nd T20I",
        teamA: "Australia",
        teamB: "West Indies",
        venue: "Melbourne Cricket Ground, Melbourne",
        format: "T20",
        status: MatchStatus.SCHEDULED,
        scheduledAt: daysFromNow(2),
    },
    {
        title: "New Zealand vs Bangladesh, 1st ODI",
        teamA: "New Zealand",
        teamB: "Bangladesh",
        venue: "Hagley Oval, Christchurch",
        format: "ODI",
        status: MatchStatus.SCHEDULED,
        scheduledAt: daysFromNow(4),
    },
    {
        title: "England vs India, 2nd Test",
        teamA: "England",
        teamB: "India",
        venue: "Lord's, London",
        format: "TEST",
        status: MatchStatus.SCHEDULED,
        scheduledAt: daysFromNow(7),
    },
    {
        title: "Afghanistan vs South Africa, 1st T20I",
        teamA: "Afghanistan",
        teamB: "South Africa",
        venue: "Sharjah Cricket Stadium, Sharjah",
        format: "T20",
        status: MatchStatus.SCHEDULED,
        scheduledAt: daysFromNow(9),
    },
    {
        title: "Sri Lanka vs West Indies, 3rd ODI",
        teamA: "Sri Lanka",
        teamB: "West Indies",
        venue: "R. Premadasa Stadium, Colombo",
        format: "ODI",
        status: MatchStatus.SCHEDULED,
        scheduledAt: daysFromNow(12),
    },
];

async function seedUsersData(): Promise<void> {
    for (const user of seedUsers) {
        const passwordHash = await argon2.hash(user.password, {
            type: argon2.argon2id,
        });

        await prisma.user.upsert({
            where: { email: user.email },
            update: {
                name: user.name,
                passwordHash,
                role: user.role,
            },
            create: {
                name: user.name,
                email: user.email,
                passwordHash,
                role: user.role,
            },
        });

        console.log(`Seeded user ${user.email} (${user.role})`);
    }
}

async function seedMatchesData(): Promise<void> {
    for (const match of seedMatches) {
        const existing = await prisma.match.findFirst({
            where: { title: match.title },
            select: { id: true },
        });

        if (existing) {
            await prisma.match.update({
                where: { id: existing.id },
                data: match,
            });
            console.log(`Updated match "${match.title}" (${match.status})`);
        } else {
            await prisma.match.create({ data: match });
            console.log(`Created match "${match.title}" (${match.status})`);
        }
    }
}

async function main(): Promise<void> {
    await seedUsersData();
    await seedMatchesData();

    console.log("\nSeed complete. Postman login credentials:");
    for (const user of seedUsers) {
        console.log(`  ${user.role.padEnd(5)} ${user.email} / ${user.password}`);
    }
}

main()
    .catch((error) => {
        console.error("Seed failed:", error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
