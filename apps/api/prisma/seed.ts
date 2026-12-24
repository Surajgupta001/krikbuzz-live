import "dotenv/config";

import argon2 from "argon2";

import { prisma } from "../src/lib/prisma.js";
import { MatchStatus, PlayerRole, Role } from "../src/generated/prisma/client.js";

/**
 * Krikbuzz Live — database seed
 *
 * Run:  bun run db:seed            (from apps/api or repo root)
 *   or: bunx prisma db seed        (via migrations.seed in prisma.config.ts)
 *
 * Idempotent: users are upserted by unique email; matches are matched by
 * their unique seed title (Match has no unique constraint in the schema),
 * then updated. The scoring fixture is created only when the match has no
 * innings yet, so re-running never duplicates or overwrites recorded scores.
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

interface SeedPlayer {
    name: string;
    role: PlayerRole;
    battingStyle: string;
    bowlingStyle: string | null;
    dateOfBirth: string;
}

interface SeedTeam {
    name: string;
    shortName: string;
    country: string;
    logo: string;
    players: SeedPlayer[];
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
        const [teamA, teamB] = await Promise.all([
            prisma.team.findUnique({
                where: { name: match.teamA },
            }),
            prisma.team.findUnique({
                where: { name: match.teamB },
            }),
        ]);

        const relationData = {
            teamAId: teamA?.id ?? null,
            teamBId: teamB?.id ?? null,
        };

        const existing = await prisma.match.findFirst({
            where: { title: match.title },
            select: { id: true },
        });

        if (existing) {
            await prisma.match.update({
                where: { id: existing.id },
                data: { ...match, ...relationData },
            });
            console.log(`Updated match "${match.title}" (${match.status})`);
        } else {
            await prisma.match.create({
                data: { ...match, ...relationData },
            });
            console.log(`Created match "${match.title}" (${match.status})`);
        }
    }
}

async function seedInningsData(): Promise<void> {
    const match = await prisma.match.findFirst({
        where: { title: "Pakistan vs Sri Lanka, 3rd T20I" },
        select: {
            id: true,
            teamAId: true,
            teamBId: true,
        },
    });

    if (!match?.teamAId || !match.teamBId) {
        throw new Error(
            "Cannot seed innings: Pakistan vs Sri Lanka match teams are not linked",
        );
    }

    const battingTeamId = match.teamAId;
    const bowlingTeamId = match.teamBId;

    const [babar, rizwan, theekshana] = await Promise.all([
        prisma.player.findFirst({
            where: { name: "Babar Azam", teamId: battingTeamId },
            select: { id: true },
        }),
        prisma.player.findFirst({
            where: { name: "Mohammad Rizwan", teamId: battingTeamId },
            select: { id: true },
        }),
        prisma.player.findFirst({
            where: { name: "Maheesh Theekshana", teamId: bowlingTeamId },
            select: { id: true },
        }),
    ]);

    if (!babar || !rizwan || !theekshana) {
        throw new Error(
            "Cannot seed innings: one or more Pakistan or Sri Lanka players are missing",
        );
    }

    const deliveries = [
        { batterRuns: 1, commentary: "Babar Azam takes a single." },
        { batterRuns: 4, commentary: "Mohammad Rizwan finds the boundary." },
        { batterRuns: 0, commentary: "Dot ball." },
        { batterRuns: 1, commentary: "Mohammad Rizwan rotates the strike." },
        { batterRuns: 1, commentary: "Babar Azam takes a single." },
        { batterRuns: 6, commentary: "SIX! Mohammad Rizwan clears the ropes." },
    ];

    const created = await prisma.$transaction(async (tx) => {
        const existingInnings = await tx.innings.findUnique({
            where: {
                matchId_inningsNumber: {
                    matchId: match.id,
                    inningsNumber: 1,
                },
            },
            select: { id: true },
        });

        if (existingInnings) {
            return false;
        }

        const previousBall = await tx.ball.aggregate({
            where: { matchId: match.id },
            _max: { seq: true },
        });
        const firstSequence = (previousBall._max.seq ?? 0) + 1;

        const innings = await tx.innings.create({
            data: {
                matchId: match.id,
                inningsNumber: 1,
                battingTeamId,
                bowlingTeamId,
                totalRuns: deliveries.reduce(
                    (total, delivery) => total + delivery.batterRuns,
                    0,
                ),
                legalBalls: deliveries.length,
                strikerId: babar.id,
                nonStrikerId: rizwan.id,
                currentBowlerId: theekshana.id,
            },
        });

        let strikerId = babar.id;
        let nonStrikerId = rizwan.id;
        const balls = deliveries.map((delivery, index) => {
            const ball = {
                matchId: match.id,
                inningsId: innings.id,
                seq: firstSequence + index,
                innings: 1,
                over: 0,
                ballInOver: index + 1,
                strikerId,
                nonStrikerId,
                bowlerId: theekshana.id,
                batterRuns: delivery.batterRuns,
                extras: 0,
                totalRuns: delivery.batterRuns,
                extraType: "NONE" as const,
                wideRuns: 0,
                noBallRuns: 0,
                byeRuns: 0,
                legByeRuns: 0,
                penaltyRuns: 0,
                isLegal: true,
                isWicket: false,
                commentary: delivery.commentary,
            };

            if (delivery.batterRuns % 2 === 1) {
                [strikerId, nonStrikerId] = [nonStrikerId, strikerId];
            }

            if (index === deliveries.length - 1) {
                [strikerId, nonStrikerId] = [nonStrikerId, strikerId];
            }

            return ball;
        });

        await tx.ball.createMany({ data: balls });
        await tx.innings.update({
            where: { id: innings.id },
            data: { strikerId, nonStrikerId },
        });

        return true;
    });

    console.log(
        created
            ? "Created a one-over Pakistan vs Sri Lanka innings scoring fixture"
            : "Skipped innings fixture: Pakistan vs Sri Lanka already has innings",
    );
}

const seedTeams: SeedTeam[] = [
    {
        name: "India",
        shortName: "IND",
        country: "India",
        logo: "https://flagcdn.com/w320/in.png",
        players: [
            { name: "Rohit Sharma", role: PlayerRole.BATSMAN, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_OFF_BREAK", dateOfBirth: "1987-04-30" },
            { name: "Virat Kohli", role: PlayerRole.BATSMAN, battingStyle: "RIGHT_HAND", bowlingStyle: null, dateOfBirth: "1988-11-05" },
            { name: "Shubman Gill", role: PlayerRole.BATSMAN, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_OFF_BREAK", dateOfBirth: "1999-09-08" },
            { name: "Hardik Pandya", role: PlayerRole.ALL_ROUNDER, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_FAST_MEDIUM", dateOfBirth: "1993-10-11" },
            { name: "Jasprit Bumrah", role: PlayerRole.BOWLER, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_FAST", dateOfBirth: "1993-12-06" },
        ],
    },
    {
        name: "Australia",
        shortName: "AUS",
        country: "Australia",
        logo: "https://flagcdn.com/w320/au.png",
        players: [
            { name: "Pat Cummins", role: PlayerRole.BOWLER, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_FAST", dateOfBirth: "1993-05-08" },
            { name: "Steve Smith", role: PlayerRole.BATSMAN, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_LEG_BREAK", dateOfBirth: "1989-06-02" },
            { name: "Travis Head", role: PlayerRole.BATSMAN, battingStyle: "LEFT_HAND", bowlingStyle: "LEFT_ARM_OFF_BREAK", dateOfBirth: "1993-12-29" },
            { name: "Glenn Maxwell", role: PlayerRole.ALL_ROUNDER, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_OFF_BREAK", dateOfBirth: "1988-10-14" },
            { name: "Mitchell Starc", role: PlayerRole.BOWLER, battingStyle: "LEFT_HAND", bowlingStyle: "LEFT_ARM_FAST", dateOfBirth: "1990-01-30" },
        ],
    },
    {
        name: "England",
        shortName: "ENG",
        country: "England",
        logo: "https://flagcdn.com/w320/gb-eng.png",
        players: [
            { name: "Jos Buttler", role: PlayerRole.WICKET_KEEPER, battingStyle: "RIGHT_HAND", bowlingStyle: null, dateOfBirth: "1990-09-08" },
            { name: "Joe Root", role: PlayerRole.BATSMAN, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_OFF_BREAK", dateOfBirth: "1990-12-30" },
            { name: "Ben Stokes", role: PlayerRole.ALL_ROUNDER, battingStyle: "LEFT_HAND", bowlingStyle: "RIGHT_ARM_FAST_MEDIUM", dateOfBirth: "1991-06-04" },
            { name: "Harry Brook", role: PlayerRole.BATSMAN, battingStyle: "RIGHT_HAND", bowlingStyle: null, dateOfBirth: "1999-02-22" },
            { name: "Jofra Archer", role: PlayerRole.BOWLER, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_FAST", dateOfBirth: "1995-04-01" },
        ],
    },
    {
        name: "South Africa",
        shortName: "SA",
        country: "South Africa",
        logo: "https://flagcdn.com/w320/za.png",
        players: [
            { name: "Aiden Markram", role: PlayerRole.ALL_ROUNDER, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_OFF_BREAK", dateOfBirth: "1994-10-04" },
            { name: "Quinton de Kock", role: PlayerRole.WICKET_KEEPER, battingStyle: "LEFT_HAND", bowlingStyle: null, dateOfBirth: "1992-12-17" },
            { name: "David Miller", role: PlayerRole.BATSMAN, battingStyle: "LEFT_HAND", bowlingStyle: "RIGHT_ARM_OFF_BREAK", dateOfBirth: "1989-06-10" },
            { name: "Kagiso Rabada", role: PlayerRole.BOWLER, battingStyle: "LEFT_HAND", bowlingStyle: "RIGHT_ARM_FAST", dateOfBirth: "1995-05-25" },
            { name: "Anrich Nortje", role: PlayerRole.BOWLER, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_FAST", dateOfBirth: "1993-11-16" },
        ],
    },
    {
        name: "New Zealand",
        shortName: "NZ",
        country: "New Zealand",
        logo: "https://flagcdn.com/w320/nz.png",
        players: [
            { name: "Kane Williamson", role: PlayerRole.BATSMAN, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_OFF_BREAK", dateOfBirth: "1990-08-08" },
            { name: "Devon Conway", role: PlayerRole.WICKET_KEEPER, battingStyle: "LEFT_HAND", bowlingStyle: "RIGHT_ARM_OFF_BREAK", dateOfBirth: "1991-07-08" },
            { name: "Daryl Mitchell", role: PlayerRole.ALL_ROUNDER, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_MEDIUM", dateOfBirth: "1991-05-20" },
            { name: "Mitchell Santner", role: PlayerRole.ALL_ROUNDER, battingStyle: "LEFT_HAND", bowlingStyle: "SLOW_LEFT_ARM_ORTHODOX", dateOfBirth: "1992-02-05" },
            { name: "Trent Boult", role: PlayerRole.BOWLER, battingStyle: "RIGHT_HAND", bowlingStyle: "LEFT_ARM_FAST", dateOfBirth: "1989-07-22" },
        ],
    },
    {
        name: "Pakistan",
        shortName: "PAK",
        country: "Pakistan",
        logo: "https://flagcdn.com/w320/pk.png",
        players: [
            { name: "Babar Azam", role: PlayerRole.BATSMAN, battingStyle: "RIGHT_HAND", bowlingStyle: null, dateOfBirth: "1994-10-15" },
            { name: "Mohammad Rizwan", role: PlayerRole.WICKET_KEEPER, battingStyle: "RIGHT_HAND", bowlingStyle: null, dateOfBirth: "1992-06-01" },
            { name: "Shaheen Afridi", role: PlayerRole.BOWLER, battingStyle: "LEFT_HAND", bowlingStyle: "LEFT_ARM_FAST", dateOfBirth: "2000-04-06" },
            { name: "Shadab Khan", role: PlayerRole.ALL_ROUNDER, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_LEG_BREAK", dateOfBirth: "1998-10-04" },
            { name: "Fakhar Zaman", role: PlayerRole.BATSMAN, battingStyle: "LEFT_HAND", bowlingStyle: "SLOW_LEFT_ARM_ORTHODOX", dateOfBirth: "1990-04-10" },
        ],
    },
    {
        name: "Sri Lanka",
        shortName: "SL",
        country: "Sri Lanka",
        logo: "https://flagcdn.com/w320/lk.png",
        players: [
            { name: "Kusal Mendis", role: PlayerRole.WICKET_KEEPER, battingStyle: "RIGHT_HAND", bowlingStyle: null, dateOfBirth: "1995-02-02" },
            { name: "Pathum Nissanka", role: PlayerRole.BATSMAN, battingStyle: "RIGHT_HAND", bowlingStyle: null, dateOfBirth: "1998-05-18" },
            { name: "Charith Asalanka", role: PlayerRole.BATSMAN, battingStyle: "LEFT_HAND", bowlingStyle: "RIGHT_ARM_OFF_BREAK", dateOfBirth: "1997-06-29" },
            { name: "Wanindu Hasaranga", role: PlayerRole.ALL_ROUNDER, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_LEG_BREAK", dateOfBirth: "1997-07-29" },
            { name: "Maheesh Theekshana", role: PlayerRole.BOWLER, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_OFF_BREAK", dateOfBirth: "2000-08-01" },
        ],
    },
    {
        name: "Bangladesh",
        shortName: "BAN",
        country: "Bangladesh",
        logo: "https://flagcdn.com/w320/bd.png",
        players: [
            { name: "Shakib Al Hasan", role: PlayerRole.ALL_ROUNDER, battingStyle: "LEFT_HAND", bowlingStyle: "SLOW_LEFT_ARM_ORTHODOX", dateOfBirth: "1987-03-24" },
            { name: "Litton Das", role: PlayerRole.WICKET_KEEPER, battingStyle: "RIGHT_HAND", bowlingStyle: null, dateOfBirth: "1994-02-16" },
            { name: "Mushfiqur Rahim", role: PlayerRole.WICKET_KEEPER, battingStyle: "RIGHT_HAND", bowlingStyle: null, dateOfBirth: "1987-06-09" },
            { name: "Mustafizur Rahman", role: PlayerRole.BOWLER, battingStyle: "LEFT_HAND", bowlingStyle: "LEFT_ARM_FAST_MEDIUM", dateOfBirth: "1995-09-06" },
            { name: "Taskin Ahmed", role: PlayerRole.BOWLER, battingStyle: "LEFT_HAND", bowlingStyle: "RIGHT_ARM_FAST", dateOfBirth: "1995-04-03" },
        ],
    },
    {
        name: "Afghanistan",
        shortName: "AFG",
        country: "Afghanistan",
        logo: "https://flagcdn.com/w320/af.png",
        players: [
            { name: "Rashid Khan", role: PlayerRole.BOWLER, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_LEG_BREAK", dateOfBirth: "1998-09-20" },
            { name: "Rahmanullah Gurbaz", role: PlayerRole.WICKET_KEEPER, battingStyle: "RIGHT_HAND", bowlingStyle: null, dateOfBirth: "2001-11-28" },
            { name: "Mohammad Nabi", role: PlayerRole.ALL_ROUNDER, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_OFF_BREAK", dateOfBirth: "1985-01-01" },
            { name: "Ibrahim Zadran", role: PlayerRole.BATSMAN, battingStyle: "RIGHT_HAND", bowlingStyle: null, dateOfBirth: "2001-12-12" },
            { name: "Mujeeb Ur Rahman", role: PlayerRole.BOWLER, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_OFF_BREAK", dateOfBirth: "2001-03-28" },
        ],
    },
    {
        name: "West Indies",
        shortName: "WI",
        country: "West Indies",
        logo: "https://flagcdn.com/w320/jm.png",
        players: [
            { name: "Nicholas Pooran", role: PlayerRole.WICKET_KEEPER, battingStyle: "LEFT_HAND", bowlingStyle: null, dateOfBirth: "1995-10-02" },
            { name: "Shai Hope", role: PlayerRole.WICKET_KEEPER, battingStyle: "RIGHT_HAND", bowlingStyle: null, dateOfBirth: "1993-11-10" },
            { name: "Andre Russell", role: PlayerRole.ALL_ROUNDER, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_FAST", dateOfBirth: "1988-04-29" },
            { name: "Jason Holder", role: PlayerRole.ALL_ROUNDER, battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_FAST_MEDIUM", dateOfBirth: "1991-11-05" },
            { name: "Shimron Hetmyer", role: PlayerRole.BATSMAN, battingStyle: "LEFT_HAND", bowlingStyle: "RIGHT_ARM_LEG_BREAK", dateOfBirth: "1996-12-26" },
        ],
    },
];

async function seedTeamsData(): Promise<void> {
    let teamsProcessed = 0;
    let playersCreated = 0;
    let playersUpdated = 0;

    for (const seedTeam of seedTeams) {
        const { players, ...teamData } = seedTeam;

        const team = await prisma.team.upsert({
            where: {
                shortName: teamData.shortName,
            },
            update: {
                name: teamData.name,
                country: teamData.country,
                logo: teamData.logo,
            },
            create: teamData,
        });

        teamsProcessed++;

        for (const player of players) {
            const playerData = {
                name: player.name,
                fullName: player.name,
                country: team.country,
                role: player.role,
                battingStyle: player.battingStyle,
                bowlingStyle: player.bowlingStyle,
                dateOfBirth: new Date(
                    `${player.dateOfBirth}T00:00:00.000Z`,
                ),
                teamId: team.id,
            };

            const existingPlayer = await prisma.player.findFirst({
                where: {
                    name: player.name,
                    country: team.country,
                },
                select: {
                    id: true,
                },
            });

            if (existingPlayer) {
                await prisma.player.update({
                    where: {
                        id: existingPlayer.id,
                    },
                    data: playerData,
                });

                playersUpdated++;
            } else {
                await prisma.player.create({
                    data: playerData,
                });

                playersCreated++;
            }
        }

        console.log(
            `Seeded team: ${team.name} (${players.length} players)`,
        );
    }

    console.log("\nTeams and Players Seed Summary:");
    console.log(`Teams processed: ${teamsProcessed}`);
    console.log(`New players created: ${playersCreated}`);
    console.log(`Existing players updated: ${playersUpdated}`);
}

async function main(): Promise<void> {
    await seedUsersData();
    await seedTeamsData();
    await seedMatchesData();
    await seedInningsData();

    console.log("\nSeed complete. Postman login credentials:");

    for (const user of seedUsers) {
        console.log(
            `  ${user.role.padEnd(5)} ${user.email} / ${user.password}`,
        );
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
