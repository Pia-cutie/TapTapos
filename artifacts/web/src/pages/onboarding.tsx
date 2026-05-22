import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useCreateBusiness } from "@workspace/api-client-react";
import { useBusiness } from "@/lib/business-context";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

const businessSchema = z.object({
  name: z.string().min(1, "Name is required"),
  type: z.enum(["restaurant", "cafe", "retail", "bakery", "salon", "gym", "other"]),
});

export default function Onboarding() {
  const [, setLocation] = useLocation();
  const { setActiveBusinessId } = useBusiness();
  const queryClient = useQueryClient();
  
  const form = useForm<z.infer<typeof businessSchema>>({
    resolver: zodResolver(businessSchema),
    defaultValues: {
      name: "",
      type: "restaurant",
    },
  });

  const createBusiness = useCreateBusiness();

  const onSubmit = (data: z.infer<typeof businessSchema>) => {
    createBusiness.mutate({ data }, {
      onSuccess: (business) => {
        setActiveBusinessId(business.id);
        queryClient.invalidateQueries({ queryKey: ["listBusinesses"] });
        setLocation("/dashboard");
      }
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Create your business</CardTitle>
          <CardDescription>Let's set up your TapTapos workspace.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Business Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Acme Cafe" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Business Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="restaurant">Restaurant</SelectItem>
                        <SelectItem value="cafe">Cafe</SelectItem>
                        <SelectItem value="retail">Retail</SelectItem>
                        <SelectItem value="bakery">Bakery</SelectItem>
                        <SelectItem value="salon">Salon</SelectItem>
                        <SelectItem value="gym">Gym</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full" disabled={createBusiness.isPending}>
                {createBusiness.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Create Business
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
