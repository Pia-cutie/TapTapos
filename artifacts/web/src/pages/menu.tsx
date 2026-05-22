import { useState } from "react";
import { useBusiness } from "@/lib/business-context";
import { 
  useListCategories, 
  useListProducts,
  useCreateCategory,
  useCreateProduct,
  useUpdateProduct,
  useDeleteProduct,
  getListCategoriesQueryKey,
  getListProductsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Loader2, Plus, Edit2, Trash2, Tag, Coffee } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const productSchema = z.object({
  name: z.string().min(1, "Name is required"),
  price: z.coerce.number().min(0, "Price must be positive"),
  categoryId: z.coerce.number().optional(),
  description: z.string().optional(),
  isAvailable: z.boolean().default(true),
  sku: z.string().optional(),
});

type ProductFormValues = z.infer<typeof productSchema>;

export default function Menu() {
  const { activeBusinessId } = useBusiness();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);

  const { data: categories, isLoading: loadingCategories } = useListCategories(activeBusinessId!, {
    query: { enabled: !!activeBusinessId, queryKey: getListCategoriesQueryKey(activeBusinessId!) }
  });

  const { data: products, isLoading: loadingProducts } = useListProducts(
    activeBusinessId!, 
    { categoryId: selectedCategoryId || undefined },
    { query: { enabled: !!activeBusinessId, queryKey: [...getListProductsQueryKey(activeBusinessId!), selectedCategoryId] } }
  );

  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: "",
      price: 0,
      isAvailable: true,
      description: "",
      sku: "",
    },
  });

  const openNewProductModal = () => {
    setEditingProduct(null);
    form.reset({
      name: "",
      price: 0,
      categoryId: selectedCategoryId || (categories && categories.length > 0 ? categories[0].id : undefined),
      isAvailable: true,
      description: "",
      sku: "",
    });
    setProductModalOpen(true);
  };

  const openEditProductModal = (product: any) => {
    setEditingProduct(product);
    form.reset({
      name: product.name,
      price: product.price,
      categoryId: product.categoryId || undefined,
      isAvailable: product.isAvailable,
      description: product.description || "",
      sku: product.sku || "",
    });
    setProductModalOpen(true);
  };

  const onSubmitProduct = (data: ProductFormValues) => {
    if (editingProduct) {
      updateProduct.mutate({
        businessId: activeBusinessId!,
        productId: editingProduct.id,
        data
      }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListProductsQueryKey(activeBusinessId!) });
          setProductModalOpen(false);
          toast({ title: "Product updated" });
        }
      });
    } else {
      createProduct.mutate({
        businessId: activeBusinessId!,
        data
      }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListProductsQueryKey(activeBusinessId!) });
          setProductModalOpen(false);
          toast({ title: "Product created" });
        }
      });
    }
  };

  const handleDeleteProduct = (id: number) => {
    if (confirm("Are you sure you want to delete this product?")) {
      deleteProduct.mutate({
        businessId: activeBusinessId!,
        productId: id
      }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListProductsQueryKey(activeBusinessId!) });
          toast({ title: "Product deleted" });
        }
      });
    }
  };

  const handleToggleAvailability = (product: any, checked: boolean) => {
    updateProduct.mutate({
      businessId: activeBusinessId!,
      productId: product.id,
      data: { isAvailable: checked }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProductsQueryKey(activeBusinessId!) });
      }
    });
  };

  return (
    <div className="flex h-full animate-in fade-in duration-500 bg-muted/10">
      {/* Sidebar for Categories */}
      <div className="w-64 border-r border-border bg-card flex flex-col">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h2 className="font-semibold text-lg flex items-center gap-2"><Tag className="h-4 w-4" /> Categories</h2>
          <Button variant="ghost" size="icon" className="h-8 w-8"><Plus className="h-4 w-4" /></Button>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          <button
            onClick={() => setSelectedCategoryId(null)}
            className={`w-full flex items-center px-3 py-2 text-sm rounded-md transition-colors ${
              selectedCategoryId === null ? 'bg-primary text-primary-foreground font-medium' : 'hover:bg-muted text-foreground'
            }`}
          >
            All Products
          </button>
          {loadingCategories ? (
            <div className="flex justify-center p-4"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
          ) : (
            categories?.map(category => (
              <button
                key={category.id}
                onClick={() => setSelectedCategoryId(category.id)}
                className={`w-full flex items-center px-3 py-2 text-sm rounded-md transition-colors ${
                  selectedCategoryId === category.id ? 'bg-primary text-primary-foreground font-medium' : 'hover:bg-muted text-foreground'
                }`}
              >
                {category.name}
              </button>
            ))
          )}
        </div>
      </div>

      {/* Main Content for Products */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="p-6 border-b border-border bg-card flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Menu Items</h1>
            <p className="text-muted-foreground mt-1">Manage your products and availability</p>
          </div>
          <Button onClick={openNewProductModal} className="gap-2">
            <Plus className="h-4 w-4" /> Add Product
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loadingProducts ? (
            <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
          ) : products?.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center p-8 bg-card rounded-lg border border-dashed">
              <Coffee className="h-16 w-16 text-muted-foreground mb-4 opacity-20" />
              <h3 className="text-xl font-medium">No products found</h3>
              <p className="text-muted-foreground mt-2 mb-6">Create your first product in this category.</p>
              <Button onClick={openNewProductModal}>Add Product</Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
              {products?.map(product => (
                <Card key={product.id} className={`overflow-hidden transition-all duration-200 hover:shadow-md ${!product.isAvailable ? 'opacity-70 grayscale-[0.5]' : ''}`}>
                  {product.imageUrl ? (
                    <div className="h-40 w-full bg-muted bg-cover bg-center" style={{ backgroundImage: `url(${product.imageUrl})` }} />
                  ) : (
                    <div className="h-32 w-full bg-muted/50 flex items-center justify-center">
                      <Coffee className="h-8 w-8 text-muted-foreground/30" />
                    </div>
                  )}
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <h3 className="font-bold truncate" title={product.name}>{product.name}</h3>
                        <p className="text-xs text-muted-foreground">{categories?.find(c => c.id === product.categoryId)?.name || 'Uncategorized'}</p>
                      </div>
                      <span className="font-bold text-primary">${product.price.toFixed(2)}</span>
                    </div>
                    {product.description && <p className="text-sm text-muted-foreground line-clamp-2 mb-4 h-10">{product.description}</p>}
                    
                    <div className="flex items-center justify-between mt-4 pt-4 border-t border-border">
                      <div className="flex items-center gap-2">
                        <Switch 
                          checked={product.isAvailable} 
                          onCheckedChange={(c) => handleToggleAvailability(product, c)}
                          disabled={updateProduct.isPending}
                        />
                        <Label className="text-xs">{product.isAvailable ? 'Available' : 'Sold Out'}</Label>
                      </div>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => openEditProductModal(product)}>
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDeleteProduct(product.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      <Dialog open={productModalOpen} onOpenChange={setProductModalOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingProduct ? "Edit Product" : "Add New Product"}</DialogTitle>
            <DialogDescription>Fill in the product details below.</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmitProduct)} className="space-y-4 py-4">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem>
                  <FormLabel>Product Name</FormLabel>
                  <FormControl><Input placeholder="E.g. Cappuccino" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="price" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Price ($)</FormLabel>
                    <FormControl><Input type="number" step="0.01" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                
                <FormField control={form.control} name="categoryId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select onValueChange={(val) => field.onChange(parseInt(val))} value={field.value?.toString() || ""}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {categories?.map(c => <SelectItem key={c.id} value={c.id.toString()}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl><Input placeholder="Brief description..." {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="sku" render={({ field }) => (
                  <FormItem>
                    <FormLabel>SKU (Optional)</FormLabel>
                    <FormControl><Input placeholder="Item code" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                
                <FormField control={form.control} name="isAvailable" render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm h-[68px] mt-2">
                    <div className="space-y-0.5">
                      <FormLabel>Available</FormLabel>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )} />
              </div>

              <DialogFooter className="pt-4">
                <Button variant="outline" type="button" onClick={() => setProductModalOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={createProduct.isPending || updateProduct.isPending}>
                  {(createProduct.isPending || updateProduct.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {editingProduct ? "Save Changes" : "Create Product"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
