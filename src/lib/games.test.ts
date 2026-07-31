import { describe, it, expect, beforeEach } from 'vitest';
import { createTestDatabase } from '../../db/test-helpers';
import { categories, publishers, games } from '../../db/schema';
import type { Database } from './db';
import {
    getAllGames,
    getAllCategories,
    getAllGameIds,
    getAllPublishers,
    getGameById,
} from './games';

interface SeededFilterData {
    strategyCategoryId: number;
    adventureCategoryId: number;
    pubOneId: number;
    pubTwoId: number;
}

async function seedGames(db: Database): Promise<SeededFilterData> {
    const [strategyCategory] = await db
        .insert(categories)
        .values({ name: 'Strategy', description: 'cat strategy' })
        .returning({ id: categories.id });
    const [adventureCategory] = await db
        .insert(categories)
        .values({ name: 'Adventure', description: 'cat adventure' })
        .returning({ id: categories.id });

    const [pubOne] = await db
        .insert(publishers)
        .values({ name: 'Pub One', description: 'pub one' })
        .returning({ id: publishers.id });
    const [pubTwo] = await db
        .insert(publishers)
        .values({ name: 'Pub Two', description: 'pub two' })
        .returning({ id: publishers.id });

    await db.insert(games).values([
        {
            title: 'Chrono Strategy',
            description: 'Description 3',
            starRating: 4.2,
            categoryId: strategyCategory.id,
            publisherId: pubTwo.id,
        },
        {
            title: 'Alpha Strategy',
            description: 'Description 1',
            starRating: 4.6,
            categoryId: strategyCategory.id,
            publisherId: pubOne.id,
        },
        {
            title: 'Bravo Adventure',
            description: 'Description 2',
            starRating: 4.1,
            categoryId: adventureCategory.id,
            publisherId: pubOne.id,
        },
        {
            title: 'Delta Adventure',
            description: 'Description 4',
            starRating: 3.9,
            categoryId: adventureCategory.id,
            publisherId: pubTwo.id,
        },
    ]);

    return {
        strategyCategoryId: strategyCategory.id,
        adventureCategoryId: adventureCategory.id,
        pubOneId: pubOne.id,
        pubTwoId: pubTwo.id,
    };
}

describe('games data-access helpers', () => {
    let db: Database;

    beforeEach(async () => {
        db = await createTestDatabase();
    });

    it('returns all games ordered by title', async () => {
        await seedGames(db);
        const all = await getAllGames(db);
        expect(all.map((g) => g.title)).toEqual([
            'Alpha Strategy',
            'Bravo Adventure',
            'Chrono Strategy',
            'Delta Adventure',
        ]);
        expect(all[0].category).toEqual({ id: expect.any(Number), name: 'Strategy' });
        expect(all[0].publisher).toEqual({ id: expect.any(Number), name: 'Pub One' });
    });

    it('returns all game ids ordered by title', async () => {
        await seedGames(db);
        const ids = await getAllGameIds(db);
        const all = await getAllGames(db);
        expect(ids).toEqual(all.map((g) => g.id));
    });

    it('fetches a single game by id', async () => {
        await seedGames(db);
        const ids = await getAllGameIds(db);
        const game = await getGameById(db, ids[0]);
        expect(game?.title).toBe('Alpha Strategy');
    });

    it('returns null for a non-existent game', async () => {
        await seedGames(db);
        expect(await getGameById(db, 99999)).toBeNull();
    });

    it('filters games by one or more categories', async () => {
        const seeded = await seedGames(db);

        const strategyGames = await getAllGames(db, { categoryIds: [seeded.strategyCategoryId] });
        expect(strategyGames.map((game) => game.title)).toEqual(['Alpha Strategy', 'Chrono Strategy']);

        const allGamesFromCategoryFilter = await getAllGames(db, {
            categoryIds: [seeded.strategyCategoryId, seeded.adventureCategoryId],
        });
        expect(allGamesFromCategoryFilter.map((game) => game.title)).toEqual([
            'Alpha Strategy',
            'Bravo Adventure',
            'Chrono Strategy',
            'Delta Adventure',
        ]);
    });

    it('filters games by publisher', async () => {
        const seeded = await seedGames(db);

        const pubOneGames = await getAllGames(db, { publisherId: seeded.pubOneId });
        expect(pubOneGames.map((game) => game.title)).toEqual(['Alpha Strategy', 'Bravo Adventure']);
    });

    it('supports combined category and publisher filters', async () => {
        const seeded = await seedGames(db);

        const filtered = await getAllGames(db, {
            categoryIds: [seeded.strategyCategoryId],
            publisherId: seeded.pubOneId,
        });

        expect(filtered.map((game) => game.title)).toEqual(['Alpha Strategy']);
    });

    it('returns no games when filters have no matching rows', async () => {
        const seeded = await seedGames(db);

        const filtered = await getAllGames(db, {
            categoryIds: [seeded.strategyCategoryId],
            publisherId: seeded.pubTwoId + 999,
        });

        expect(filtered).toEqual([]);
    });

    it('returns categories and publishers ordered by name', async () => {
        await seedGames(db);

        const allCategories = await getAllCategories(db);
        const allPublishers = await getAllPublishers(db);

        expect(allCategories.map((category) => category.name)).toEqual(['Adventure', 'Strategy']);
        expect(allPublishers.map((publisher) => publisher.name)).toEqual(['Pub One', 'Pub Two']);
    });
});
