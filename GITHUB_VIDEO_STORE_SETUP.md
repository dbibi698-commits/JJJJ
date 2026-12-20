# GitHub diye Video Store

## Setup
1. GitHub e notun repo banao: `videogram-videos`
2. Repo public rakho, na hole video play korte problem hobe.
3. GitHub Settings > Developer settings > Fine-grained tokens > Generate new token
4. Token e sudhu `videogram-videos` repo select koro.
5. Permission: Contents = Read and write
6. App er `GitHubStorage.kt` file e boshao:
   - OWNER = tomar GitHub username
   - REPO = videogram-videos
   - TOKEN = tomar token

## Limit
- Ei code 25 MB porjonto video GitHub API diye upload korbe.
- GitHub regular repo te 100 MiB er beshi file block kore.
- Boro video / onek user hole GitHub bhalo video store na.
  Tokhon Firebase Storage, Cloudinary, Supabase ba S3 use korte hobe.

## Security warning
Token app er bhitore thakle onno keu ber kore nite pare.
Personal test er jonno thik ache, public app er jonno backend lagbe.
Token karo sathe share koro na.
