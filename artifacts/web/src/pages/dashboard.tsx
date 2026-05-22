import { useState } from "react";
import { useBusiness } from "@/lib/business-context";
import { 
  useGetDashboardSummary, 
  useGetRecentOrders, 
  useGetSalesChart, 
  useGetTopProducts, 
  useGetPaymentBreakdown,
  getGetDashboardSummaryQueryKey,
  getGetRecentOrdersQueryKey,
  getGetSalesChartQueryKey,
  getGetTopProductsQueryKey,
  getGetPaymentBreakdownQueryKey 
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, DollarSign, ShoppingCart, Clock, Activity, TrendingUp } from "lucide-react";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from "recharts";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";

const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))'];

export default function Dashboard() {
  const { activeBusinessId } = useBusiness();
  const [chartPeriod, setChartPeriod] = useState<"7d" | "30d">("7d");

  const { data: summary, isLoading: loadingSummary } = useGetDashboardSummary(activeBusinessId!, {
    query: { enabled: !!activeBusinessId, queryKey: getGetDashboardSummaryQueryKey(activeBusinessId!) }
  });

  const { data: recentOrders, isLoading: loadingOrders } = useGetRecentOrders(activeBusinessId!, { limit: 5 }, {
    query: { enabled: !!activeBusinessId, queryKey: getGetRecentOrdersQueryKey(activeBusinessId!), refetchInterval: 10000 }
  });

  const { data: salesData, isLoading: loadingSales } = useGetSalesChart(activeBusinessId!, { period: chartPeriod }, {
    query: { enabled: !!activeBusinessId, queryKey: getGetSalesChartQueryKey(activeBusinessId!) }
  });

  const { data: topProducts, isLoading: loadingProducts } = useGetTopProducts(activeBusinessId!, { limit: 5 }, {
    query: { enabled: !!activeBusinessId, queryKey: getGetTopProductsQueryKey(activeBusinessId!) }
  });

  const { data: paymentBreakdown, isLoading: loadingPayments } = useGetPaymentBreakdown(activeBusinessId!, {
    query: { enabled: !!activeBusinessId, queryKey: getGetPaymentBreakdownQueryKey(activeBusinessId!) }
  });

  if (!activeBusinessId) return null;

  return (
    <div className="p-8 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
      </div>
      
      {loadingSummary ? (
        <div className="flex h-32 items-center justify-center"><Loader2 className="animate-spin text-primary" /></div>
      ) : summary ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card className="hover-elevate transition-all">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Today's Revenue</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${summary.todayRevenue.toFixed(2)}</div>
              {summary.revenueGrowth !== undefined && (
                <p className="text-xs text-muted-foreground flex items-center mt-1">
                  <TrendingUp className="h-3 w-3 mr-1 text-green-500" />
                  <span className={summary.revenueGrowth >= 0 ? "text-green-500" : "text-red-500"}>
                    {summary.revenueGrowth > 0 ? "+" : ""}{summary.revenueGrowth.toFixed(1)}%
                  </span>
                  <span className="ml-1">vs last week</span>
                </p>
              )}
            </CardContent>
          </Card>
          <Card className="hover-elevate transition-all">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Orders Today</CardTitle>
              <ShoppingCart className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summary.todayOrders}</div>
              <p className="text-xs text-muted-foreground mt-1">
                Avg order: ${summary.avgOrderValue.toFixed(2)}
              </p>
            </CardContent>
          </Card>
          <Card className="hover-elevate transition-all">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Pending Orders</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summary.pendingOrders}</div>
              <p className="text-xs text-muted-foreground mt-1">Waiting to be prepared</p>
            </CardContent>
          </Card>
          <Card className="hover-elevate transition-all">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Active Orders</CardTitle>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summary.activeOrders}</div>
              <p className="text-xs text-muted-foreground mt-1">Currently in progress</p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Sales Overview</CardTitle>
              <CardDescription>Revenue and order volume over time</CardDescription>
            </div>
            <Tabs value={chartPeriod} onValueChange={(v) => setChartPeriod(v as any)} className="w-[120px]">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="7d">7D</TabsTrigger>
                <TabsTrigger value="30d">30D</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent className="px-2">
            {loadingSales ? (
              <div className="flex h-[300px] items-center justify-center"><Loader2 className="animate-spin text-primary" /></div>
            ) : salesData && salesData.length > 0 ? (
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={salesData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis 
                      dataKey="date" 
                      tickFormatter={(val) => format(new Date(val), 'MMM d')}
                      tick={{ fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis 
                      yAxisId="left"
                      tick={{ fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(val) => `$${val}`}
                    />
                    <YAxis 
                      yAxisId="right" 
                      orientation="right" 
                      tick={{ fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                      labelFormatter={(val) => format(new Date(val), 'MMM d, yyyy')}
                    />
                    <Bar yAxisId="left" dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} name="Revenue" />
                    <Bar yAxisId="right" dataKey="orders" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} name="Orders" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-[300px] items-center justify-center text-muted-foreground">No sales data available</div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>Top Products</CardTitle>
            <CardDescription>Best selling items by revenue</CardDescription>
          </CardHeader>
          <CardContent>
            {loadingProducts ? (
              <div className="flex h-[300px] items-center justify-center"><Loader2 className="animate-spin text-primary" /></div>
            ) : topProducts && topProducts.length > 0 ? (
              <div className="space-y-6">
                {topProducts.map((product, i) => (
                  <div key={product.productId} className="flex items-center">
                    <div className="w-8 h-8 rounded bg-primary/10 text-primary flex items-center justify-center font-bold mr-4">
                      {i + 1}
                    </div>
                    <div className="flex-1 space-y-1">
                      <p className="text-sm font-medium leading-none">{product.productName}</p>
                      <p className="text-xs text-muted-foreground">{product.totalSold} sold</p>
                    </div>
                    <div className="font-medium">
                      ${product.totalRevenue.toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex h-[300px] items-center justify-center text-muted-foreground">No product data available</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Live Order Feed</CardTitle>
            <CardDescription>Real-time updates of incoming orders</CardDescription>
          </CardHeader>
          <CardContent>
            {loadingOrders ? (
              <div className="flex h-32 items-center justify-center"><Loader2 className="animate-spin text-primary" /></div>
            ) : recentOrders && recentOrders.length > 0 ? (
              <div className="space-y-4">
                {recentOrders.map(order => (
                  <div key={order.id} className="flex items-center justify-between border-b pb-4 last:border-0 last:pb-0 hover:bg-muted/50 p-2 -mx-2 rounded-md transition-colors">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-sm font-medium leading-none">Order #{order.id}</p>
                        {order.status === 'pending' && (
                          <span className="flex h-2 w-2 rounded-full bg-blue-500 animate-pulse"></span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(order.createdAt), 'h:mm a')} • {order.customerName || "Walk-in"} • {order.orderType.replace('_', ' ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-sm font-bold">${order.total.toFixed(2)}</span>
                      <Badge variant={order.status === 'completed' ? 'default' : order.status === 'pending' ? 'secondary' : 'outline'}>
                        {order.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex h-32 items-center justify-center text-muted-foreground">No recent orders</div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>Payment Methods</CardTitle>
            <CardDescription>Breakdown by transaction volume</CardDescription>
          </CardHeader>
          <CardContent>
            {loadingPayments ? (
              <div className="flex h-[200px] items-center justify-center"><Loader2 className="animate-spin text-primary" /></div>
            ) : paymentBreakdown && paymentBreakdown.length > 0 ? (
              <div className="h-[250px] w-full flex flex-col items-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={paymentBreakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="amount"
                      nameKey="method"
                    >
                      {paymentBreakdown.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(value: number) => [`$${value.toFixed(2)}`, 'Amount']}
                      contentStyle={{ borderRadius: '8px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex flex-wrap justify-center gap-4 mt-2">
                  {paymentBreakdown.map((entry, index) => (
                    <div key={entry.method} className="flex items-center text-xs">
                      <div className="w-3 h-3 rounded-sm mr-1" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                      <span className="capitalize">{entry.method} ({entry.count})</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex h-[200px] items-center justify-center text-muted-foreground">No payment data available</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
