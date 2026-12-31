import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createProduct, deletePhoto, getProduct, getProducts, uploadPhoto } from "../lib/api";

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

export const useSavePhoto = () => useProductMutation(({ productId, file }) => uploadPhoto(productId, file));
export const useDeletePhoto = () => useProductMutation(({ productId }) => deletePhoto(productId));

/** Creates the product, then its photo. A failed photo is reported without repeating the product. */
export const useAddProduct = () => useProductMutation(async ({ name, price, photo }) => {
  const product = await createProduct({ name, price });
  if (!photo) return { product };
  try {
    await uploadPhoto(product.id, photo);
    return { product };
  } catch (error) {
    return { product, photoError: error.message };
  }
});
