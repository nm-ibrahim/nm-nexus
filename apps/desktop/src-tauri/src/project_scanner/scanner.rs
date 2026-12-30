use std::fs;
use std::path::{ Path, PathBuf };

const MAX_SCAN_DEPTH: usize = 20;
const MAX_SCAN_FILES: usize = 10_000;

#[derive(Debug, Clone, serde::Serialize)]
pub struct ScannedFile {
    pub path: String,
    pub name: String,
    pub extension: Option<String>,
    pub size: u64,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct ScanResult {
    pub root_path: String,
    pub files: Vec<ScannedFile>,
    pub total_files: usize,
    pub total_size: u64,
    pub file_types: std::collections::HashMap<String, usize>,
}

pub fn scan_project(root: &Path) -> Result<ScanResult, String> {
    if !root.exists() {
        return Err("Project directory does not exist".to_string());
    }

    if !root.is_dir() {
        return Err("Selected path is not a directory".to_string());
    }

    let mut files = Vec::new();

    scan_directory(root, root, &mut files, 0)?;

    let total_size = files
        .iter()
        .map(|file| file.size)
        .sum();

    // Count files by extension.
    let mut file_types = std::collections::HashMap::new();

    for file in &files {
        let file_type = match &file.extension {
            Some(extension) => format!(".{}", extension),
            None => "(no extension)".to_string(),
        };

        *file_types.entry(file_type).or_insert(0) += 1;
    }

    Ok(ScanResult {
        root_path: root.to_string_lossy().to_string(),
        total_files: files.len(),
        total_size,
        file_types,
        files,
    })
}

fn scan_directory(
    root: &Path,
    current: &Path,
    files: &mut Vec<ScannedFile>,
    depth: usize
) -> Result<(), String> {
    if files.len() >= MAX_SCAN_FILES || depth > MAX_SCAN_DEPTH {
        return Ok(());
    }

    let entries = fs
        ::read_dir(current)
        .map_err(|error| format!("Failed to read directory: {error}"))?;

    for entry in entries {
        if files.len() >= MAX_SCAN_FILES {
            break;
        }

        let entry = entry.map_err(|error| error.to_string())?;
        let path = entry.path();

        let metadata = fs::symlink_metadata(&path).map_err(|error| error.to_string())?;

        // Never follow symbolic links.
        if metadata.file_type().is_symlink() {
            continue;
        }

        if metadata.is_dir() {
            let directory_name = entry.file_name().to_string_lossy().to_string();

            if should_skip_directory(&directory_name) || depth >= MAX_SCAN_DEPTH {
                continue;
            }

            scan_directory(root, &path, files, depth + 1)?;
        } else if metadata.is_file() {
            let file_name = entry.file_name().to_string_lossy().to_string();

            if should_skip_file(&file_name, metadata.len()) {
                continue;
            }

            let relative_path = path
                .strip_prefix(root)
                .unwrap_or(&path)
                .to_string_lossy()
                .to_string();

            let extension = PathBuf::from(&file_name)
                .extension()
                .map(|ext| ext.to_string_lossy().to_string());

            files.push(ScannedFile {
                path: relative_path,
                name: file_name,
                extension,
                size: metadata.len(),
            });
        }
    }

    Ok(())
}

fn should_skip_directory(name: &str) -> bool {
    matches!(
        name,
        "node_modules" |
            "dist" |
            "build" |
            "target" |
            ".git" |
            ".next" |
            ".nuxt" |
            ".turbo" |
            "coverage" |
            "vendor" |
            "__pycache__"
    )
}

fn should_skip_file(name: &str, size: u64) -> bool {
    let lower_name = name.to_lowercase();

    let sensitive = [".env", ".pem", ".key", ".p12", ".pfx", "id_rsa", "id_ed25519"];

    if sensitive.iter().any(|pattern| lower_name.contains(pattern)) {
        return true;
    }

    let binary_extensions = [
        "png",
        "jpg",
        "jpeg",
        "gif",
        "webp",
        "ico",
        "icns",
        "bmp",
        "mp3",
        "mp4",
        "wav",
        "ogg",
        "avi",
        "mov",
        "pdf",
        "zip",
        "rar",
        "7z",
        "gz",
        "exe",
        "dll",
        "so",
        "dylib",
        "woff",
        "woff2",
        "ttf",
        "otf",
    ];

    let extension = Path::new(name)
        .extension()
        .and_then(|ext| ext.to_str())
        .unwrap_or("")
        .to_lowercase();

    if binary_extensions.contains(&extension.as_str()) {
        return true;
    }

    // Skip files larger than 2 MB.
    size > 2 * 1024 * 1024
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::time::{ SystemTime, UNIX_EPOCH };

    fn create_test_directory() -> PathBuf {
        let unique_id = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();

        let directory = std::env::temp_dir().join(format!("nm-nexus-scanner-test-{unique_id}"));

        fs::create_dir_all(&directory).unwrap();
        directory
    }

    #[test]
    fn scans_project_files() {
        let root = create_test_directory();

        fs::write(root.join("main.rs"), "fn main() {}").unwrap();
        fs::write(root.join("README.md"), "# Test").unwrap();

        let result = scan_project(&root).unwrap();

        assert_eq!(result.total_files, 2);

        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn skips_generated_directories() {
        let root = create_test_directory();

        let generated = root.join("node_modules");
        fs::create_dir_all(&generated).unwrap();

        fs::write(generated.join("package.js"), "generated").unwrap();
        fs::write(root.join("main.ts"), "console.log('hello')").unwrap();

        let result = scan_project(&root).unwrap();

        assert_eq!(result.total_files, 1);
        assert_eq!(result.files[0].name, "main.ts");

        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn rejects_nonexistent_directory() {
        let root = create_test_directory();
        let missing = root.join("missing");

        assert!(scan_project(&missing).is_err());

        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn skips_sensitive_files() {
        let root = create_test_directory();

        fs::write(root.join(".env"), "SECRET=value").unwrap();
        fs::write(root.join("main.rs"), "fn main() {}").unwrap();

        let result = scan_project(&root).unwrap();

        assert_eq!(result.total_files, 1);
        assert_eq!(result.files[0].name, "main.rs");

        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn respects_maximum_file_count() {
        let root = create_test_directory();

        for index in 0..MAX_SCAN_FILES + 5 {
            fs::write(root.join(format!("file-{index}.txt")), "test").unwrap();
        }

        let result = scan_project(&root).unwrap();

        assert_eq!(result.total_files, MAX_SCAN_FILES);

        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn respects_maximum_scan_depth() {
        let root = create_test_directory();

        let mut current = root.clone();

        for depth in 1..=MAX_SCAN_DEPTH + 1 {
            current = current.join(format!("level-{depth}"));
            fs::create_dir_all(&current).unwrap();

            fs::write(current.join(format!("file-{depth}.txt")), "test").unwrap();
        }

        let result = scan_project(&root).unwrap();

        assert_eq!(result.total_files, MAX_SCAN_DEPTH);

        assert!(
            result.files
                .iter()
                .all(|file| {
                    file.path.matches(std::path::MAIN_SEPARATOR).count() <= MAX_SCAN_DEPTH
                })
        );

        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn skips_binary_files() {
        let root = create_test_directory();

        fs::write(root.join("main.rs"), "fn main() {}").unwrap();
        fs::write(root.join("logo.png"), [137, 80, 78, 71]).unwrap();
        fs::write(root.join("icon.ico"), [0, 0, 1, 0]).unwrap();

        let result = scan_project(&root).unwrap();

        assert_eq!(result.total_files, 1);
        assert_eq!(result.files[0].name, "main.rs");

        fs::remove_dir_all(root).unwrap();
    }
}
