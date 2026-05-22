import { useEffect } from "react";
import { useBusiness } from "@/lib/business-context";
import { 
  useGetBusiness, 
  useUpdateBusiness,
  getGetBusinessQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Store, MapPin, Phone, Building } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

const settingsSchema = z.object({
  name: z.string().min(1, "Name is required"),
  type: z.enum(["restaurant", "cafe", "retail", "bakery", "salon", "gym", "other"]),
  description: z.string().optional().or(z.literal("")),
  address: z.string().optional().or(z.literal("")),
  phone: z.string().optional().or(z.literal("")),
  currency: z.string().default("USD"),
  timezone: z.string().default("UTC"),
});

export default function Settings() {
  const { activeBusinessId } = useBusiness();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: business, isLoading } = useGetBusiness(activeBusinessId!, {
    query: { enabled: !!activeBusinessId, queryKey: getGetBusinessQueryKey(activeBusinessId!) }
  });

  const updateBusiness = useUpdateBusiness();

  const form = useForm<z.infer<typeof settingsSchema>>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      name: "",
      type: "restaurant",
      description: "",
      address: "",
      phone: "",
      currency: "USD",
      timezone: "UTC",
    },
  });

  useEffect(() => {
    if (business) {
      form.reset({
        name: business.name,
        type: business.type as any,
        description: business.description || "",
        address: business.address || "",
        phone: business.phone || "",
        currency: business.currency || "USD",
        timezone: business.timezone || "UTC",
      });
    }
  }, [business, form]);

  const onSubmit = (data: z.infer<typeof settingsSchema>) => {
    updateBusiness.mutate({
      businessId: activeBusinessId!,
      data: {
        name: data.name,
        type: data.type,
        description: data.description || undefined,
        address: data.address || undefined,
        phone: data.phone || undefined,
        currency: data.currency,
        timezone: data.timezone,
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetBusinessQueryKey(activeBusinessId!) });
        queryClient.invalidateQueries({ queryKey: ["listBusinesses"] });
        toast({ title: "Settings updated successfully" });
      }
    });
  };

  if (isLoading || !business) {
    return <div className="flex h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="p-8 max-w-4xl mx-auto w-full animate-in fade-in duration-500">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Business Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your shop details and preferences</p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Store className="h-5 w-5 text-primary" /> Basic Information</CardTitle>
              <CardDescription>This information will be displayed on receipts and public menus.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Business Name</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                
                <FormField control={form.control} name="type" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Business Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="restaurant">Restaurant</SelectItem>
                        <SelectItem value="cafe">Cafe</SelectItem>
                        <SelectItem value="retail">Retail Store</SelectItem>
                        <SelectItem value="bakery">Bakery</SelectItem>
                        <SelectItem value="salon">Salon / Spa</SelectItem>
                        <SelectItem value="gym">Gym / Fitness</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem>
                  <FormLabel>Description / Slogan</FormLabel>
                  <FormControl><Textarea placeholder="A short description of your business..." {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><MapPin className="h-5 w-5 text-primary" /> Contact & Location</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <FormField control={form.control} name="address" render={({ field }) => (
                <FormItem>
                  <FormLabel>Full Address</FormLabel>
                  <FormControl><Textarea placeholder="123 Main St, City, Country" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              
              <FormField control={form.control} name="phone" render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone Number</FormLabel>
                  <FormControl><Input placeholder="+1 555 123 4567" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Building className="h-5 w-5 text-primary" /> Regional Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField control={form.control} name="currency" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Currency</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="USD">USD ($)</SelectItem>
                        <SelectItem value="EUR">EUR (€)</SelectItem>
                        <SelectItem value="GBP">GBP (£)</SelectItem>
                        <SelectItem value="PHP">PHP (₱)</SelectItem>
                        <SelectItem value="CAD">CAD (£)</SelectItem>
                        <SelectItem value="AUD">AUD ($)</SelectItem>
                        <SelectItem value="JPY">JPY ($)</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                
                <FormField control={form.control} name="timezone" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Timezone</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="UTC">UTC</SelectItem>
                        <SelectItem value="America/New_York">Eastern Time (US)</SelectItem>
                        <SelectItem value="America/Chicago">Central Time (US)</SelectItem>
                        <SelectItem value="America/Denver">Mountain Time (US)</SelectItem>
                        <SelectItem value="America/Los_Angeles">Pacific Time (US)</SelectItem>
                        <SelectItem value="Europe/London">London</SelectItem>
                        <SelectItem value="Europe/Paris">Paris</SelectItem>
                        <SelectItem value="Asia/Tokyo">Tokyo</SelectItem>
                        <SelectItem value="Asia/Manila">Manila</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-4 pb-12">
            <Button type="button" variant="outline" onClick={() => form.reset()}>Discard Changes</Button>
            <Button type="submit" disabled={updateBusiness.isPending}>
              {updateBusiness.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Settings
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
