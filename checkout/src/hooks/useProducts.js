import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createProduct, getProduct, getProducts, removeProduct, updateProduct } from "../lib/api";

const key = ["products"];

export const useProducts = () => useQuery({ queryKey: key, queryFn: getProducts });

export function useProduct(productId) {
  const client = useQueryClient();
  return useQuery({
    queryKey: [...key, productId],
    queryFn: ({ signal }) => getProduct(productId, signal),
    placeholderData: () => client.getQueryData(key)?.find((product) => product.id === productId),
  });
}

function useProductMutation(mutationFn) {
  const client = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => client.invalidateQueries({ queryKey: key }) });
}

export const useAddProduct = () => useProductMutation(createProduct);
export const useUpdateProduct = () => useProductMutation(updateProduct);

export function useRemoveProduct() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: removeProduct,
    // Only the list is loaded again. The removed product's own page would answer 404.
    onSuccess: (_, productId) => {
      client.setQueryData(key, (products) => products?.filter((product) => product.id !== productId));
      client.invalidateQueries({ queryKey: key, exact: true });
    },
  });
}
