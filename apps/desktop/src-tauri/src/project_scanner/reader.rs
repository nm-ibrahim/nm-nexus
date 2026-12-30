use std::fs;
use std::path::{ Component, Path, PathBuf };

const MAX_FILE_SIZE: u64 = 2 * 1024 * 1024;

pub fn read_project_file(root: &Path, relative_path: &str) -> Result<String, String> {
    if relative_path.trim().is_empty() {
        return Err("File path cannot be empty".to_string());
    }

    let relative = Path::new(relative_path);

    if
        relative.is_absolute() ||
        relative
            .components()
            .any(|component| {
                matches!(
                    component,
                    Component::ParentDir | Component::RootDir | Component::Prefix(_)
                )
            })
    {
        return Err("Invalid project file path".to_string());
    }

    if relative.components().any(|component| { matches!(component, Component::CurDir) }) {
        return Err("Invalid project file path".to_string());
    }

    let root = fs
        ::canonicalize(root)
        .map_err(|error| format!("Invalid project directory: {error}"))?;

    if !root.is_dir() {
        return Err("Project path is not a directory".to_string());
    }

    let target = root.join(relative);

    let mut current = PathBuf::from(&root);

    for component in relative.components() {
        current.push(component);

        let component_name = component.as_os_str().to_string_lossy();

        let skipped_directories = [
            "node_modules",
            "dist",
            "build",
            "target",
            ".git",
            ".next",
            ".nuxt",
            ".turbo",
            "coverage",
            "vendor",
            "__pycache__",
        ];

        if skipped_directories.contains(&component_name.as_ref()) {
            return Err("Generated directories cannot be indexed".to_string());
        }

        let metadata = fs
            ::symlink_metadata(&current)
            .map_err(|_| "Project file not found".to_string())?;
        if metadata.file_type().is_symlink() {
            return Err("Symbolic links are not allowed".to_string());
        }
    }

    let target = fs
        ::canonicalize(&target)
        .map_err(|_| "Unable to resolve project file".to_string())?;

    if !target.starts_with(&root) {
        return Err("File is outside the project directory".to_string());
    }

    let metadata = fs
        ::metadata(&target)
        .map_err(|error| format!("Unable to read file metadata: {error}"))?;

    if !metadata.is_file() {
        return Err("Selected path is not a file".to_string());
    }

    if metadata.len() > MAX_FILE_SIZE {
        return Err("File exceeds the 2 MB size limit".to_string());
    }

    let file_name = target
        .file_name()
        .and_then(|name| name.to_str())
        .ok_or_else(|| "Invalid file name".to_string())?
        .to_lowercase();

    let sensitive = [".env", ".pem", ".key", ".p12", ".pfx", "id_rsa", "id_ed25519"];

    if sensitive.iter().any(|pattern| file_name.contains(pattern)) {
        return Err("Sensitive files cannot be indexed".to_string());
    }

    fs::read_to_string(&target).map_err(|error| format!("Unable to read text file: {error}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::time::{ SystemTime, UNIX_EPOCH };

    fn create_test_directory() -> PathBuf {
        let unique = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();

        let path = std::env::temp_dir().join(format!("nm-nexus-reader-test-{unique}"));

        fs::create_dir_all(&path).unwrap();

        path
    }

    #[test]
    fn reads_normal_project_file() {
        let root = create_test_directory();

        fs::write(root.join("main.ts"), "console.log('Hello');").unwrap();

        let result = read_project_file(&root, "main.ts");

        assert_eq!(result.unwrap(), "console.log('Hello');");

        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn rejects_parent_directory_traversal() {
        let root = create_test_directory();

        let result = read_project_file(&root, "../outside.txt");

        assert!(result.is_err());

        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn rejects_sensitive_files() {
        let root = create_test_directory();

        fs::write(root.join(".env"), "SECRET=value").unwrap();

        let result = read_project_file(&root, ".env");

        assert!(result.is_err());

        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn rejects_generated_directories() {
        let root = create_test_directory();

        let generated = root.join("node_modules");
        fs::create_dir_all(&generated).unwrap();
        fs::write(generated.join("package.js"), "test").unwrap();

        let result = read_project_file(&root, "node_modules/package.js");

        assert!(result.is_err());

        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn rejects_files_larger_than_limit() {
        let root = create_test_directory();

        let content = vec![b'a'; (MAX_FILE_SIZE + 1) as usize];

        fs::write(root.join("large.txt"), content).unwrap();

        let result = read_project_file(&root, "large.txt");

        assert!(result.is_err());

        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn rejects_invalid_utf8_files() {
        let root = create_test_directory();

        fs::write(root.join("binary.dat"), [0xff, 0xfe, 0xfd]).unwrap();

        let result = read_project_file(&root, "binary.dat");

        assert!(result.is_err());

        fs::remove_dir_all(root).unwrap();
    }
}
