import {
    collection,
    query,
    where,
    orderBy,
    onSnapshot,
    getDocs,
    Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COL } from "@/lib/collections";

// --- Types ---

export interface MarketingStats {
    // Totals
    totalReach: number;
    totalLeads: number;
    totalOrders: number;
    totalRevenue: number;

    // Rates
    conversionRate: number; // (orders / leads) * 100
    ctr: number; // (clicks / reach) * 100

    // Trends (vs previous period)
    trends: {
        reach: number;
        leads: number;
        orders: number;
        revenue: number;
    };
}

export interface MonthlyStats {
    reach: number;
    leads: number;
    orders: number;
    revenue: number;
}

// --- Helper Functions ---

function getMonthRange(date: Date): { start: Date; end: Date } {
    const start = new Date(date.getFullYear(), date.getMonth(), 1);
    const end = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59);
    return { start, end };
}

function getPreviousMonthRange(): { start: Date; end: Date } {
    const now = new Date();
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return getMonthRange(prevMonth);
}

function getCurrentMonthRange(): { start: Date; end: Date } {
    return getMonthRange(new Date());
}

function calculateTrend(current: number, previous: number): number {
    if (previous === 0) return current > 0 ? 100 : 0;
    return Math.round(((current - previous) / previous) * 100 * 10) / 10;
}

// --- Stats Calculation ---

export async function calculateMarketingStats(): Promise<MarketingStats> {
    const currentMonth = getCurrentMonthRange();
    const previousMonth = getPreviousMonthRange();

    // Fetch campaigns
    const campaignsSnap = await getDocs(collection(db, COL.marketingCampaigns));
    const campaigns = campaignsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    // Fetch leads
    const leadsSnap = await getDocs(collection(db, COL.marketingLeads));
    const leads = leadsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    // Fetch orders with campaignId (marketing-attributed orders)
    const ordersQuery = query(
        collection(db, COL.orders),
        where("campaignId", "!=", null)
    );
    const ordersSnap = await getDocs(ordersQuery);
    const orders = ordersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    // Calculate current month stats
    const currentStats: MonthlyStats = {
        reach: 0,
        leads: 0,
        orders: 0,
        revenue: 0,
    };

    // Calculate previous month stats
    const previousStats: MonthlyStats = {
        reach: 0,
        leads: 0,
        orders: 0,
        revenue: 0,
    };

    // Process campaigns
    campaigns.forEach((c: any) => {
        const createdAt = c.createdAt?.toDate?.() || new Date();
        const reach = c.reach || 0;

        if (createdAt >= currentMonth.start && createdAt <= currentMonth.end) {
            currentStats.reach += reach;
        } else if (createdAt >= previousMonth.start && createdAt <= previousMonth.end) {
            previousStats.reach += reach;
        }

        // Also add all-time reach for total
        currentStats.reach += reach;
    });

    // Process leads
    leads.forEach((l: any) => {
        const createdAt = l.createdAt?.toDate?.() || new Date();

        if (createdAt >= currentMonth.start && createdAt <= currentMonth.end) {
            currentStats.leads += 1;
        } else if (createdAt >= previousMonth.start && createdAt <= previousMonth.end) {
            previousStats.leads += 1;
        }
    });

    // Process orders
    orders.forEach((o: any) => {
        const createdAt = o.createdAt?.toDate?.() || new Date();
        const total = o.total || 0;

        if (createdAt >= currentMonth.start && createdAt <= currentMonth.end) {
            currentStats.orders += 1;
            currentStats.revenue += total;
        } else if (createdAt >= previousMonth.start && createdAt <= previousMonth.end) {
            previousStats.orders += 1;
            previousStats.revenue += total;
        }
    });

    // Calculate totals (all-time from campaigns)
    const totalReach = campaigns.reduce((sum: number, c: any) => sum + (c.reach || 0), 0);
    const totalLeads = leads.length;
    const totalOrders = orders.length;
    const totalRevenue = orders.reduce((sum: number, o: any) => sum + (o.total || 0), 0);

    // Calculate rates
    const conversionRate = totalLeads > 0 ? Math.round((totalOrders / totalLeads) * 100 * 100) / 100 : 0;
    const totalClicks = campaigns.reduce((sum: number, c: any) => sum + (c.clicks || 0), 0);
    const ctr = totalReach > 0 ? Math.round((totalClicks / totalReach) * 100 * 100) / 100 : 0;

    // Calculate trends
    const trends = {
        reach: calculateTrend(currentStats.reach, previousStats.reach),
        leads: calculateTrend(currentStats.leads, previousStats.leads),
        orders: calculateTrend(currentStats.orders, previousStats.orders),
        revenue: calculateTrend(currentStats.revenue, previousStats.revenue),
    };

    return {
        totalReach,
        totalLeads,
        totalOrders,
        totalRevenue,
        conversionRate,
        ctr,
        trends,
    };
}

// --- Real-time Subscription ---

export function subscribeToMarketingStats(callback: (stats: MarketingStats) => void): () => void {
    const unsubscribers: (() => void)[] = [];

    let campaigns: any[] = [];
    let leads: any[] = [];
    let orders: any[] = [];

    const recalculate = () => {
        const currentMonth = getCurrentMonthRange();
        const previousMonth = getPreviousMonthRange();

        // Current month stats
        let currentReach = 0, currentLeads = 0, currentOrders = 0, currentRevenue = 0;
        let prevReach = 0, prevLeads = 0, prevOrders = 0, prevRevenue = 0;

        // Process campaigns
        campaigns.forEach((c: any) => {
            const createdAt = c.createdAt?.toDate?.() || new Date();
            const reach = c.reach || 0;

            if (createdAt >= currentMonth.start && createdAt <= currentMonth.end) {
                currentReach += reach;
            } else if (createdAt >= previousMonth.start && createdAt <= previousMonth.end) {
                prevReach += reach;
            }
        });

        // Process leads
        leads.forEach((l: any) => {
            const createdAt = l.createdAt?.toDate?.() || new Date();

            if (createdAt >= currentMonth.start && createdAt <= currentMonth.end) {
                currentLeads += 1;
            } else if (createdAt >= previousMonth.start && createdAt <= previousMonth.end) {
                prevLeads += 1;
            }
        });

        // Process orders
        orders.forEach((o: any) => {
            const createdAt = o.createdAt?.toDate?.() || new Date();
            const total = o.total || 0;

            if (createdAt >= currentMonth.start && createdAt <= currentMonth.end) {
                currentOrders += 1;
                currentRevenue += total;
            } else if (createdAt >= previousMonth.start && createdAt <= previousMonth.end) {
                prevOrders += 1;
                prevRevenue += total;
            }
        });

        // Calculate totals
        const totalReach = campaigns.reduce((sum: number, c: any) => sum + (c.reach || 0), 0);
        const totalLeads = leads.length;
        const totalOrders = orders.length;
        const totalRevenue = orders.reduce((sum: number, o: any) => sum + (o.total || 0), 0);

        // Calculate rates
        const conversionRate = totalLeads > 0 ? Math.round((totalOrders / totalLeads) * 100 * 100) / 100 : 0;
        const totalClicks = campaigns.reduce((sum: number, c: any) => sum + (c.clicks || 0), 0);
        const ctr = totalReach > 0 ? Math.round((totalClicks / totalReach) * 100 * 100) / 100 : 0;

        // Calculate trends
        const trends = {
            reach: calculateTrend(currentReach, prevReach),
            leads: calculateTrend(currentLeads, prevLeads),
            orders: calculateTrend(currentOrders, prevOrders),
            revenue: calculateTrend(currentRevenue, prevRevenue),
        };

        callback({
            totalReach,
            totalLeads,
            totalOrders,
            totalRevenue,
            conversionRate,
            ctr,
            trends,
        });
    };

    // Subscribe to campaigns
    const campaignsUnsub = onSnapshot(
        query(collection(db, COL.marketingCampaigns), orderBy("createdAt", "desc")),
        (snapshot) => {
            campaigns = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            recalculate();
        }
    );
    unsubscribers.push(campaignsUnsub);

    // Subscribe to leads
    const leadsUnsub = onSnapshot(
        query(collection(db, COL.marketingLeads), orderBy("createdAt", "desc")),
        (snapshot) => {
            leads = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            recalculate();
        }
    );
    unsubscribers.push(leadsUnsub);

    // Subscribe to marketing-attributed orders
    const ordersUnsub = onSnapshot(
        query(collection(db, COL.orders), orderBy("createdAt", "desc")),
        (snapshot) => {
            // Filter orders with campaignId
            orders = snapshot.docs
                .map(doc => ({ id: doc.id, ...doc.data() }))
                .filter((o: any) => o.campaignId);
            recalculate();
        }
    );
    unsubscribers.push(ordersUnsub);

    // Return cleanup function
    return () => {
        unsubscribers.forEach(unsub => unsub());
    };
}

// --- Format Helpers ---

export function formatNumber(n: number): string {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
    return n.toLocaleString();
}

export function formatCurrency(n: number): string {
    return new Intl.NumberFormat("th-TH", {
        style: "currency",
        currency: "THB",
        maximumFractionDigits: 0
    }).format(n);
}

export function formatPercent(n: number): string {
    return n.toFixed(2) + '%';
}
