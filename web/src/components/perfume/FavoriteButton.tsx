import { toggleFavorite, useFavorites } from '../../stores/favorites';
import { HeartIcon } from '../Icons';

interface FavoriteButtonProps {
  perfumeId: number;
  perfumeName: string;
  large?: boolean;
}

export function FavoriteButton({ perfumeId, perfumeName, large = false }: FavoriteButtonProps) {
  const favorites = useFavorites();
  const isFavorite = favorites.has(String(perfumeId));

  return (
	<button
	  type="button"
	  className={`perfume-fav-button${large ? ' perfume-fav-button-lg' : ''}${isFavorite ? ' is-favorite' : ''}`}
	  aria-pressed={isFavorite}
	  aria-label={`Favoritar ${perfumeName}`}
	  title={isFavorite ? 'Remover dos favoritos' : 'Favoritar'}
	  data-favorite-toggle=""
	  onClick={(event) => {
		event.preventDefault();
		toggleFavorite(perfumeId);
	  }}
	>
	  <HeartIcon />
	</button>
  );
}
