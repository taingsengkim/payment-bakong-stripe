import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createProduct, getProduct, getProducts, setImage } from "../lib/api";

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
export const useSetImage = () => useProductMutation(({ productId, imageUrl }) => setImage(productId, imageUrl));
